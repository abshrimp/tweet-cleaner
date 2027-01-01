import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseLiteral,
  validateRegistry,
  parseIdentity,
  parsePage,
  plan,
  matchesRow,
  makeLimiter,
  jobKey,
  reachedBoundary,
  createClient
} from '../src/core.mjs';
import {
  emptyCache,
  ingest
} from '../src/cache.mjs';
const me = {
    id: '10',
    handle: 'alice'
  },
  id = 'abcdefghijklmnopqrstuv',
  f = {
    kind: 'posts',
    mode: 'fast',
    media: 'all',
    minLikes: 100,
    from: null,
    to: null
  };
const tweet = (id = '101', owner = '10', likes = 3) => ({
  rest_id: id,
  core: {
    user_results: {
      result: {
        rest_id: owner,
        core: {
          screen_name: owner === '10' ? 'alice' : 'bob'
        }
      }
    }
  },
  details: {
    full_text: 'alpha',
    created_at_ms: 1735689600000
  },
  counts: {
    favorite_count: likes,
    retweet_count: 0
  },
  media_entities2: [],
  reply_to_results: null
});
const page = (ts, cursor = null) => ({
  data: {
    user_result_by_screen_name: {
      result: {
        profile_user_originals_timeline: {
          timeline: {
            instructions: [{
              entries: [...ts.map(t => ({
                content: {
                  content: {
                    tweet_results: {
                      result: t
                    }
                  }
                }
              })), ...(cursor ? [{
                content: {
                  cursor_type: 'Bottom',
                  value: cursor
                }
              }] : [])]
            }]
          }
        }
      }
    }
  }
});
test('literal parser supports boolean and nested JSON, rejects executable expressions', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(parseLiteral(
    '{screenName:"alice",foo:!0,"bar":[!1,void 0]}').result)), {
    screenName: 'alice',
    foo: true,
    bar: [false, null]
  });
  assert.throws(() => parseLiteral('{a:alert(1)}'));
  assert.throws(() => parseLiteral('{__proto__:1}'));
});
test('viewer must provide actual id and handle', () => {
  assert.deepEqual(parseIdentity({
    data: {
      viewer: {
        user_results: {
          result: {
            rest_id: '10',
            core: {
              screen_name: 'alice'
            }
          }
        }
      }
    }
  }), {
    ...me,
    protected: null
  });
  assert.throws(() => parseIdentity({
    data: {
      viewer: {}
    }
  }));
});
test('Relay timeline parses owned posts, skips foreign and captures bottom cursor', () => {
  const p = parsePage(page([tweet(), tweet('102', '20')], 'NEXT'), me, 'UserOriginalsTimeline');
  assert.equal(p.rows.length, 1);
  assert.equal(p.rows[0].text, 'alpha');
  assert.equal(p.cursor, 'NEXT');
  assert.equal(p.rows[0].likes, 3);
});
test('unknown timeline fails closed', () => assert.throws(() => parsePage({
  data: {}
}, me, 'UserOriginalsTimeline')));
test('local filtering and unknown metrics fail closed', () => {
  const r = parsePage(page([tweet('101', '10', 120)]), me, 'UserOriginalsTimeline').rows[0];
  assert.equal(matchesRow(r, f), true);
  assert.equal(matchesRow({
    ...r,
    likes: null
  }, f), false);
  assert.equal(matchesRow(r, {
    ...f,
    rules: [{
      field: 'length',
      op: 'eq',
      value: '5'
    }]
  }), true);
});
test('cache saves unselected rows, deduplicates, saves cursor and blocks loops', () => {
  const c = emptyCache(),
    j = plan(f, me)[0],
    p = parsePage(page([tweet()], 'NEXT'), me, j.op);
  assert.equal(ingest(c, j, p).cursor, 'NEXT');
  assert.equal(Object.keys(c.rows).length, 1);
  assert.equal(ingest(c, j, p).blocked, true);
  assert.equal(Object.keys(c.rows).length, 1);
  assert.equal(c.jobs[jobKey(j)].complete, false);
});
test('four speed profiles, stop before send', async () => {
  for (const [s, delay] of Object.entries({
      fast: 1000,
      normal: 2000,
      slow: 5000,
      verySlow: 10000
    })) {
    let time = 0;
    const limit = makeLimiter(() => s, () => time, async ms => {
      time += ms
    });
    await limit();
    await limit();
    assert.equal(time, delay);
    await assert.rejects(limit(true, () => false));
  }
});
test('viewer_v2 response alias supported', () => {
  assert.deepEqual(parseIdentity({
    data: {
      viewer_v2: {
        user_results: {
          result: {
            rest_id: '10',
            core: {
              screen_name: 'alice'
            }
          }
        }
      }
    }
  }), {
    ...me,
    protected: null
  });
});
test('local account requires matching account-specific controls and numeric twid', async () => {
  const {
    localIdentity
  } = await import('../src/core.mjs');
  const c = 'ct0=abcdefgh; twid=u%3D10';
  assert.deepEqual(localIdentity(c, ['/alice'], ['Alice\n@alice']), me);
  assert.deepEqual(localIdentity(c, [], ['Alice\n@alice']), me);
  for (const [cookie, links, texts] of [
      [c, ['/alice'],
        ['@bob']
      ],
      [c, ['https://evil.test/alice'],
        []
      ],
      [c, ['/home'],
        []
      ],
      ['twid=u%3D10', ['/alice'],
        []
      ],
      ['ct0=abcdefgh; twid=bad', ['/alice'],
        []
      ],
      [c + '; twid=u%3D20', ['/alice'],
        []
      ]
    ]) assert.equal(localIdentity(cookie, links, texts), null);
});
import {
  extractMain,
  resolveMain,
  initialFeatures,
  stateFromScripts,
  discoverMain
} from '../src/static.mjs';
const url = 'https://abs.twimg.com/responsive-web/client-web/main.123abc.js';
const def = (name, keys = [], toggles = [], queryId = id) =>
  `a.exports={queryId:"${queryId}",operationName:"${name}",operationType:"${name==='DeleteTweet'?'mutation':'query'}",metadata:{featureSwitches:${JSON.stringify(keys)},fieldToggles:${JSON.stringify(toggles)}}}`;
const js = def('Viewer') + ';' + def('UserOriginalsTimeline', ['flag_a', 'flag_b'], [
  'withPayments']) + ';' + def('DeleteTweet');
const initial = {
  featureSwitch: {
    defaultConfig: {
      flag_a: {
        value: 'false'
      },
      flag_b: {
        value: true
      }
    },
    user: {
      config: {
        flag_a: {
          value: 'true'
        }
      }
    },
    debug: {
      flag_b: {
        value: 'false'
      }
    }
  }
};
test('static definitions extract metadata, flags resolved from initial state with overrides',
() => {
  const r = extractMain(js);
  assert.equal(r.total, 3);
  assert.equal(r.definitions.Viewer.id, id);
  const resolved = resolveMain(r, initialFeatures(initial));
  assert.deepEqual(resolved.registry.operations.UserOriginalsTimeline.features, {
    flag_a: true,
    flag_b: false
  });
  assert.deepEqual(resolved.registry.operations.UserOriginalsTimeline.fieldToggles, {
    withPayments: false
  });
});
test('unknown features default to false; conflicting IDs cannot activate operations', () => {
  const r = resolveMain(extractMain(js), {});
  assert.deepEqual(r.registry.operations.UserOriginalsTimeline.features, {flag_a: false, flag_b: false});
  assert.deepEqual(r.fallbackFeatures, ['flag_a', 'flag_b']);
  assert.equal(extractMain(js + ';' + def('Viewer', [], [], 'bbbbbbbbbbbbbbbbbbbbbb'))
    .definitions.Viewer, undefined);
});
test('inline state parser handles escaped strings, braces, and JS boolean literals without eval',
() => {
    assert.deepEqual(stateFromScripts(['window.__INITIAL_STATE__=' + JSON.stringify(initial) +
      ';window.foo=1'
    ]), initial);
    assert.equal(initialFeatures(stateFromScripts([
      'window.__INITIAL_STATE__={featureSwitch:{defaultConfig:{flag:{value:!0}}}};'
    ])).flag, true);
    assert.equal(stateFromScripts(['window.__INITIAL_STATE__=alert(1)']), null);
  });
test('cache persists only static metadata and resolves changed flag values without fetch',
async () => {
    let calls = 0,
      saved;
    const opt = {
      scripts: [url],
      fetcher: async () => {
        calls++;
        return {
          ok: true,
          text: async () => js
        }
      },
      load: async () => saved,
      save: async r => {
        saved = structuredClone(r)
      }
    };
    let r = await discoverMain({
      ...opt,
      flags: initialFeatures(initial)
    });
    assert.equal(calls, 1);
    assert.equal(saved.registry, undefined);
    assert.equal(r.registry.operations.UserOriginalsTimeline.features.flag_a, true);
    r = await discoverMain({
      ...opt,
      flags: {
        flag_a: false,
        flag_b: true
      }
    });
    assert.equal(calls, 1);
    assert.equal(r.registry.operations.UserOriginalsTimeline.features.flag_a, false);
    assert.equal(r.source, 'cache');
    await discoverMain({
      ...opt,
      flags: {
        flag_a: false,
        flag_b: true
      },
      force: true
    });
    assert.equal(calls, 2);
  });
test('Webpack planner uses userId, SearchTimeline and no speculative popularity', () => {
  assert.equal(plan(f, me)[0].vars.userId, '10');
  assert.equal(plan(f, me)[0].vars.sortByMostLiked, undefined);
  assert.equal(plan({
    ...f,
    to: Date.UTC(2020, 0, 1)
  }, me)[0].op, 'SearchTimeline');
  assert.equal(plan({
    ...f,
    kind: 'reposts'
  }, me)[0].op, 'UserRepostsTimeline');
});
test('GET client sends resolved flags; writes require valid target and account', async () => {
  let calls = [];
  const c = createClient({
    registry: resolveMain(extractMain(js), initialFeatures(initial)).registry,
    fetcher: async p => {
      calls.push(p);
      return {
        ok: true,
        json: async () => p.includes('/Viewer?') ? {
          data: {
            viewer: {
              user_results: {
                result: {
                  rest_id: '10',
                  core: {
                    screen_name: 'alice'
                  }
                }
              }
            }
          }
        } : page([tweet()])
      }
    },
    cookie: () => 'ct0=abcdefgh',
    pace: async () => {}
  });
  assert.deepEqual(await c.identity(), {
    ...me,
    protected: null
  });
  await c.timeline(me, plan(f, me)[0]);
  assert.deepEqual(JSON.parse(new URL(calls[1], 'https://x.com').searchParams.get(
    'features')), {
      flag_a: true,
      flag_b: false
    });
  assert.equal(c.canRemove('delete'), true);
  await assert.rejects(c.remove(me, {}), /対応する削除API/);
  assert.equal(calls.length, 2);
});
test(
  'reported Viewer and timeline metadata resolve all known field toggles and missing made-on-x flag',
  () => {
    const viewerToggles = ['isDelegate', 'withPayments', 'withDmBlocks',
      'withAuxiliaryUserLabels'];
    const timelineToggles = ['withPayments', 'withDmBlocks', 'withAuxiliaryUserLabels',
      'withArticleRichContentState', 'withArticlePlainText', 'withArticleSummaryText',
      'withArticleVoiceOver', 'withGrokAnalyze', 'withDisallowedReplyControls'
    ];
    const missing = 'responsive_web_made_on_x_label_enabled';
    const ops = ['SearchTimeline', 'UserOriginalsTimeline', 'UserPhotoTimeline',
      'UserRepliesTimeline', 'UserRepostsTimeline', 'UserVideoTimeline'
    ];
    const source = [def('Viewer', ['flag_a'], viewerToggles), ...ops.map(op => def(op, ['flag_a',
      missing
    ], timelineToggles))].join(';');
    const record = extractMain(source);
    const resolved = resolveMain(record, {
      flag_a: true
    });
    assert.equal(resolved.diagnostics.length, 0);
    assert.deepEqual(resolved.fallbackFeatures, [missing]);
    assert.deepEqual(resolved.registry.operations.Viewer.fieldToggles, Object.fromEntries(
      viewerToggles.map(k => [k, false])));
    for (const op of ops) {
      assert.equal(resolved.registry.operations[op].features[missing], false);
      assert.equal(Object.keys(resolved.registry.operations[op].fieldToggles).length, 9);
    }
    const live = resolveMain(record, {
      flag_a: true,
      [missing]: true
    });
    assert.equal(live.registry.operations.SearchTimeline.features[missing], true);
    assert.deepEqual(live.fallbackFeatures, []);
  });
test('unknown field toggles default to false and known defaults are preserved', () => {
  const resolved = resolveMain(extractMain(def('Viewer', ['unknown_a', 'unknown_b'], [
    'unknown_toggle', 'withGrokTranslatedBio', 'withPayments'
  ])), {});
  assert.deepEqual(resolved.registry.operations.Viewer.fieldToggles, {
    unknown_toggle: false, withGrokTranslatedBio: true, withPayments: false
  });
  assert.deepEqual(resolved.fallbackFeatures, ['unknown_a', 'unknown_b']);
  assert.deepEqual(resolved.fallbackToggles, ['unknown_toggle']);
  assert.deepEqual(resolved.diagnostics, []);
});
test('invalid field toggle names still invalidate definitions', () => {
  const r = extractMain(def('Viewer', [], ['__proto__']));
  assert.equal(r.definitions.Viewer, undefined);
});
test('only declared features are emitted, with live booleans taking precedence', () => {
  const record = extractMain(def('Viewer', ['unknown_a', 'unknown_b', 'unknown_c']));
  const resolved = resolveMain(record, {unknown_a: true, unknown_b: false, unknown_c: 'invalid', unrelated: true});
  assert.deepEqual(resolved.registry.operations.Viewer.features, {unknown_a: true, unknown_b: false, unknown_c: false});
  assert.deepEqual(resolved.fallbackFeatures, ['unknown_c']);
});

// Reproduce the user's observed response shape, with synthetic account and post IDs.
function legacyTweet(id = '101', owner = '10', pinnedIds = ['101']) {
  return {
    __typename: 'Tweet',
    rest_id: id,
    core: {
      user_results: {
        result: {
          __typename: 'User',
          rest_id: owner,
          core: {
            screen_name: owner === '10' ? 'alice' : 'bob'
          },
          pinned_items: {
            tweet_ids_str: pinnedIds
          }
        }
      }
    },
    legacy: {
      id_str: id,
      user_id_str: owner,
      created_at: 'Mon Jun 24 08:50:01 +0000 2024',
      full_text: 'own quote',
      is_quote_status: true,
      quoted_status_id_str: '202',
      favorite_count: 3,
      retweet_count: 0,
      reply_count: 1,
      quote_count: 0,
      bookmark_count: 5,
      entities: {
        user_mentions: []
      },
      lang: 'ja'
    },
    views: {
      count: '8053',
      state: 'EnabledWithCount'
    }
  };
}
const item = t => ({
  entryId: 'tweet-' + t.rest_id,
  content: {
    entryType: 'TimelineTimelineItem',
    itemContent: {
      itemType: 'TimelineTweet',
      tweet_results: {
        result: t
      }
    }
  }
});
const legacyPage = instructions => ({
  data: {
    user: {
      result: {
        __typename: 'User',
        timeline: {
          timeline: {
            instructions,
            metadata: {
              scribeConfig: {
                page: 'profileOriginals'
              }
            }
          }
        }
      }
    }
  }
});
const bottom = {
  entryId: 'cursor-bottom',
  content: {
    cursorType: 'Bottom',
    value: 'NEXT'
  }
};
const stop = {
  type: 'TimelineTerminateTimeline',
  direction: 'Bottom'
};
test(
  'reported legacy response: outer pinned quote only, ignore nested quote, termination beats bottom cursor',
  () => {
    const t = legacyTweet();
    t.quoted_status_result = {
      result: legacyTweet('202', '20', [])
    };
    const p = parsePage(legacyPage([{
      type: 'TimelinePinEntry',
      entry: item(t)
    }, {
      type: 'TimelineAddEntries',
      entries: [bottom]
    }, stop]), me, 'UserOriginalsTimeline');
    assert.equal(p.rows.length, 1);
    const r = p.rows[0];
    assert.equal(r.id, '101');
    assert.equal(r.wrapperId, '101');
    assert.equal(r.pinned, true);
    assert.equal(r.quote, true);
    assert.equal(r.reply, false);
    assert.equal(r.likes, 3);
    assert.equal(r.views, 8053);
    assert.equal(r.images, 0);
    assert.equal(r.date, '2024-06-24T08:50:01.000Z');
    assert.equal(p.cursor, null);
    assert.equal(p.terminated, true);
    const c = emptyCache();
    const st = ingest(c, plan(f, me)[0], p);
    assert.equal(st.complete, true);
    assert.equal(st.terminated, true);
  });
test(
  'duplicate pinned entries preserve pin; explicit pinned list identifies unpinned; missing list stays unknown',
  () => {
    const a = legacyTweet();
    const b = legacyTweet('102');
    const c = legacyTweet('103');
    delete c.core.user_results.result.pinned_items;
    const p = parsePage(legacyPage([{
      type: 'TimelinePinEntry',
      entry: item(a)
    }, {
      type: 'TimelineAddEntries',
      entries: [item(a), item(b), item(c), bottom]
    }]), me, 'UserOriginalsTimeline');
    assert.deepEqual(p.rows.map(r => [r.id, r.pinned]), [
      ['101', true],
      ['102', false],
      ['103', null]
    ]);
    assert.equal(p.cursor, 'NEXT');
    const cache = emptyCache(),
      j = plan(f, me)[0];
    ingest(cache, j, p);
    ingest(cache, j, {
      rows: [{
        ...p.rows[0],
        pinned: null
      }],
      cursor: null
    });
    assert.equal(cache.rows['101'].pinned, true);
  });
test('top termination does not suppress bottom cursor; foreign post is never included', () => {
  const p = parsePage(legacyPage([{
    type: 'TimelineTerminateTimeline',
    direction: 'Top'
  }, {
    type: 'TimelineAddEntries',
    entries: [item(legacyTweet('202', '20')), bottom]
  }]), me, 'UserOriginalsTimeline');
  assert.equal(p.rows.length, 0);
  assert.equal(p.cursor, 'NEXT');
  assert.equal(p.terminated, false);
});

const writeRegistry = resolveMain(extractMain(js + ';' + def('DeleteRetweet').replace('"query"',
  '"mutation"')), initialFeatures(initial)).registry;
const ownRow = {
  id: '101',
  wrapperId: '101',
  ownerId: '10',
  authorId: '10',
  action: 'delete'
};
const repostRow = {
  id: '202',
  wrapperId: '102',
  ownerId: '10',
  authorId: '20',
  action: 'unrepost'
};

function writeMock(response, {
  cookie = () => 'ct0=abcdefgh; twid=u%3D10',
  can = () => true,
  status = 200,
  pace = async () => {}
} = {}) {
  const calls = [];
  const client = createClient({
    registry: writeRegistry,
    cookie,
    can,
    pace,
    fetcher: async (path, options) => {
      calls.push({
        path,
        options
      });
      return {
        ok: status === 200,
        status,
        json: async () => response
      }
    }
  });
  return {
    calls,
    client
  };
}
test('delete uses observed payload and only accepts exact empty tweet_results', async () => {
  const {
    calls,
    client
  } = writeMock({
    data: {
      delete_tweet: {
        tweet_results: {}
      }
    }
  });
  let recorded = false;
  await client.remove(me, ownRow, async () => {
    assert.equal(calls.length, 0);
    recorded = true;
  });
  assert.equal(recorded, true);
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].path, `/i/api/graphql/${id}/DeleteTweet`);
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    variables: {
      tweet_id: '101'
    },
    queryId: id
  });
});
test('unrepost uses source id, not wrapper id, and validates returned id', async () => {
  const {
    calls,
    client
  } = writeMock({
    data: {
      unretweet: {
        source_tweet_results: {
          result: {
            rest_id: '202'
          }
        }
      }
    }
  });
  await client.remove(me, repostRow);
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    variables: {
      source_tweet_id: '202'
    },
    queryId: id
  });
  assert.match(calls[0].path, /DeleteRetweet$/);
});
test('malformed success, GraphQL errors and HTTP errors stop after one request', async () => {
  for (const response of [{
      data: {
        delete_tweet: {}
      }
    }, {
      data: {
        delete_tweet: {
          tweet_results: null
        }
      }
    }, {
      data: {
        delete_tweet: {
          tweet_results: {
            result: {
              rest_id: '101'
            }
          }
        }
      }
    }, {
      data: {
        delete_tweet: {
          tweet_results: {}
        }
      },
      errors: [{
        message: 'error'
      }]
    }]) {
    const {
      calls,
      client
    } = writeMock(response);
    await assert.rejects(client.remove(me, ownRow));
    assert.equal(calls.length, 1);
  }
  const a = writeMock({
    data: {
      unretweet: {
        source_tweet_results: {
          result: {
            rest_id: '999'
          }
        }
      }
    }
  });
  await assert.rejects(a.client.remove(me, repostRow));
  assert.equal(a.calls.length, 1);
  for (const status of [401, 403, 404, 429, 500]) {
    const a = writeMock({}, {
      status
    });
    await assert.rejects(a.client.remove(me, ownRow));
    assert.equal(a.calls.length, 1);
  }
});
test(
  'foreign, ambiguous, already handled, switched account, stopped, or failed journal never sends',
  async () => {
    const a = writeMock({});
    for (const row of [{
        ...ownRow,
        ownerId: '20'
      }, {
        ...ownRow,
        authorId: '20'
      }, {
        ...ownRow,
        id: '202'
      }, {
        ...ownRow,
        uncertain: true
      }, {
        ...ownRow,
        done: true
      }, {
        ...repostRow,
        wrapperId: '202'
      }]) await assert.rejects(a.client.remove(me, row));
    await assert.rejects(a.client.remove(me, ownRow, async () => {
      throw Error('disk full')
    }));
    assert.equal(a.calls.length, 0);
    const b = writeMock({}, {
      cookie: () => 'ct0=abcdefgh; twid=u%3D20'
    });
    await assert.rejects(b.client.remove(me, ownRow));
    assert.equal(b.calls.length, 0);
    let stopped = false;
    const c = writeMock({}, {
      can: () => !stopped,
      pace: async () => {
        stopped = true
      }
    });
    await assert.rejects(c.client.remove(me, ownRow));
    assert.equal(c.calls.length, 0);
  });
test('mutation with unexpected flags is not enabled', () => {
  const registry = structuredClone(writeRegistry);
  registry.operations.DeleteTweet.features.unknown = true;
  const c = createClient({
    registry,
    fetcher: () => {
      throw Error('not expected')
    },
    cookie: () => '',
    pace: async () => {}
  });
  assert.equal(c.canRemove('delete'), false);
});
import {
  parseFxPage
} from '../src/fx.mjs';
const fxPost = {
  type: 'status',
  provider: 'twitter',
  id: '101',
  author: {
    id: '10',
    screen_name: 'alice'
  },
  text: 'hello',
  created_timestamp: 1735689600,
  reposted_by: null,
  replying_to: null,
  media: {},
  likes: 2
};
test('Fx page rejects foreign posts, incomplete repost identity, and tombstones', () => {
  const p = parseFxPage({
    code: 200,
    results: [fxPost, {
      ...fxPost,
      id: '102',
      author: {
        id: '20',
        screen_name: 'bob'
      }
    }, {
      ...fxPost,
      id: '103',
      reposted_by: {
        id: '10'
      }
    }, {
      ...fxPost,
      type: 'tombstone'
    }],
    cursor: {
      bottom: 'NEXT'
    }
  }, me);
  assert.equal(p.rows.length, 1);
  assert.equal(p.rows[0].external, true);
  assert.equal(p.rows[0].pinned, null);
  assert.equal(p.cursor, 'NEXT');
  assert.equal(p.rows[0].likes, 2);
});
test('Fx candidates send only a mutation for an owned public post; no detail request', async () => {
  const {
    calls,
    client
  } = writeMock({
    data: {
      delete_tweet: {
        tweet_results: {}
      }
    }
  });
  await client.remove({
    ...me,
    protected: false
  }, {
    ...ownRow,
    external: true
  });
  assert.equal(calls.length, 1);
  assert.match(calls[0].path ?? calls[0].url ?? calls[0][0] ?? String(calls[0]),
    /DeleteTweet/);
});
test('Fx candidate not eligible for private account or mismatched owner', async () => {
  const {
    calls,
    client
  } = writeMock({});
  await assert.rejects(client.remove({
    ...me,
    protected: true
  }, {
    ...ownRow,
    external: true
  }));
  await assert.rejects(client.remove({
    ...me,
    protected: false
  }, {
    ...ownRow,
    external: true,
    authorId: '20'
  }));
  assert.equal(calls.length, 0);
});
test('Viewer distinguishes public/private/unknown', () => {
  const make = v => ({
    data: {
      viewer: {
        user_results: {
          result: {
            rest_id: '10',
            core: {
              screen_name: 'alice'
            },
            privacy: {
              protected: v
            }
          }
        }
      }
    }
  });
  for (const v of [true, false, null]) assert.equal(parseIdentity(make(v)).protected, v);
});
test('exclude rules remove matches and unknown values; nonpost kind keeps replies and reposts',
() => {
    const base = {
      id: '1',
      wrapperId: '1',
      ownerId: '10',
      action: 'delete',
      reply: false,
      text: 'hello',
      likes: 5,
      media: false,
      date: '2025-01-01T00:00:00.000Z'
    };
    const g = {
      kind: 'all',
      media: 'all',
      rules: [],
      excludeRules: [{
        field: 'likes',
        op: 'ge',
        value: '10'
      }]
    };
    assert.equal(matchesRow(base, g), true);
    assert.equal(matchesRow({
      ...base,
      likes: 12
    }, g), false);
    assert.equal(matchesRow({
      ...base,
      likes: null
    }, g), false);
    const t = Date.parse('2025-01-01T00:00:00.000Z');
    assert.equal(matchesRow(base, {
      ...g,
      excludeRules: [{
        field: 'time',
        op: 'ge',
        value: String(t)
      }]
    }), false);
    assert.equal(matchesRow(base, {
      ...g,
      excludeRules: [{
        field: 'time',
        op: 'le',
        value: String(t - 1)
      }]
    }), true);
    const np = {
      kind: 'nonpost',
      media: 'all'
    };
    assert.equal(matchesRow(base, np), false);
    assert.equal(matchesRow({
      ...base,
      reply: true
    }, np), true);
    assert.equal(matchesRow({
      ...base,
      action: 'unrepost'
    }, np), true);
    assert.deepEqual(plan({
      kind: 'nonpost',
      mode: 'normal',
      media: 'all'
    }, {
      id: '10',
      handle: 'alice'
    }).map(j => j.op), ['UserRepliesTimeline', 'UserRepostsTimeline']);
  });

// Execute the deployed bridge in a fake window, exercising the actual request URL and response handling.
import {
  runInNewContext
} from 'node:vm';
import {
  readFileSync
} from 'node:fs';
const bridgeSource = readFileSync(new URL('../src/fx-bridge.js', import.meta.url), 'utf8');
async function bridgeMock(responses,options={}){
  const messages = [], requests = [], starts = [];
  const nodes = {status: {}, stop: {}, progress: {setAttribute(k, v) {this[k] = v;}}};
  let receive, clock = Date.now();
  class MockDate extends Date {
    static now() { return clock; }
  }
  const opener = {
    postMessage(data, origin) {
      assert.equal(origin, 'https://x.com');
      messages.push(data);
      if (data.type === 'XC_FX_WAIT' && options.stopOnWait) nodes.stop.onclick();
      if (data.type === 'XC_FX_PAGE') {
        queueMicrotask(() => receive({origin, source: opener, data: {type: 'XC_FX_ACK', nonce: data.nonce}}));
      }
    }
  };
  // Advance the test clock for short pacing/countdown timers only, not the ACK watchdog.
  const mockTimeout = (callback, ms) => ms <= 1000
    ? setTimeout(() => {clock += Math.max(0, ms); callback();}, 0)
    : setTimeout(callback, ms);
  runInNewContext(bridgeSource, {
    window: {opener, addEventListener(_, f) {receive = f;}},
    document: {getElementById: id => nodes[id]},
    AbortController, AbortSignal, URL,
    Date: MockDate, performance: {now: () => clock},
    setTimeout: mockTimeout, clearTimeout,
    fetch: async u => {
      requests.push(String(u));
      starts.push(clock);
      const r = responses.shift();
      assert.ok(r);
      return {ok: r.status === 200, status: r.status, headers: r.headers, json: async () => r.body};
    }
  });
  await receive({origin:'https://x.com',source:opener,data:{type:'XC_FX_START',handle:'alice',userId:'10',nonce:'00000000-0000-4000-8000-000000000001',speed:'fast',...options}});
  return {messages, requests, nodes, starts};
}
test('Fx bridge continues beyond 50 pages and 1000 posts until the final cursor', async () => {
  const pageCount = 55;
  const responses = Array.from({length: pageCount}, (_, i) => ({
    status: 200,
    body: {
      code: 200,
      results: Array.from({length: 20}, (_, j) => ({id: String(i * 20 + j + 1)})),
      cursor: {bottom: i + 1 < pageCount ? String(i + 1) : null}
    }
  }));
  const {messages, requests, nodes, starts} = await bridgeMock(responses);
  assert.equal(requests.length, pageCount);
  assert.equal(messages.filter(m => m.type === 'XC_FX_PAGE').reduce((n, m) => n + m.page.results.length, 0), 1100);
  assert.equal(messages.at(-1).type, 'XC_FX_DONE');
  assert.equal(messages.at(-1).reason, 'end');
  assert.equal(nodes.progress['data-state'], 'done');
  assert.ok(starts.slice(1).every((at, i) => at - starts[i] >= 65));
});
test('Fx bridge uses numeric ID and omits with_replies for originals', async () => {
  const {
    messages,
    requests
  } = await bridgeMock([{
    status: 200,
    body: {
      code: 200,
      results: [],
      cursor: {
        bottom: null
      }
    }
  }], {
    withReplies: false
  });
  assert.equal(requests[0], 'https://api.fxtwitter.com/2/profile/id:10/statuses?count=100');
  assert.equal(messages.at(-1).type, 'XC_FX_DONE');
});
test('Fx bridge 404 preserves ambiguity, reports cursor and mode, never retries', async () => {
  const {
    messages,
    requests
  } = await bridgeMock([{
    status: 404,
    body: {
      code: 404,
      results: []
    }
  }], {
    cursor: 'NEXT'
  });
  assert.equal(requests.length, 1);
  assert.equal(new URL(requests[0]).searchParams.get('with_replies'), 'true');
  assert.equal(new URL(requests[0]).searchParams.get('cursor'), 'NEXT');
  assert.equal(messages.at(-1).type, 'XC_FX_ERROR');
  assert.match(messages.at(-1).message, /HTTP 404.*カーソルあり.*results: 0/);
});
test('Fx bridge retries the same cursor after 429 with increasing fallback waits', async () => {
  const {messages, requests, starts} = await bridgeMock([
    {status: 429, body: {code: 429}},
    {status: 429, body: {code: 429}},
    {status: 200, body: {code: 200, results: []}}
  ], {cursor: 'NEXT'});
  assert.equal(requests.length, 3);
  assert.equal(new Set(requests).size, 1);
  assert.ok(starts[1] - starts[0] >= 10_000);
  assert.ok(starts[2] - starts[1] >= 20_000);
  assert.ok(messages.some(m => m.type === 'XC_FX_WAIT'));
  assert.equal(messages.at(-1).type, 'XC_FX_DONE');
});

import {
  coverageNotice
} from '../src/cache.mjs';
import {
  matchRule
} from '../src/core.mjs';
test('text matching supports contains, exact, prefix, suffix and excludes', () => {
  const r = {
    text: 'alpha beta',
    reply: false,
    action: 'delete'
  };
  const base = {
    kind: 'all',
    media: 'all'
  };
  for (const [op, value, yes] of [
      ['contains', 'pha', true],
      ['eq', 'alpha beta', true],
      ['eq', 'alpha', false],
      ['prefix', 'alpha', true],
      ['suffix', 'beta', true],
      ['suffix', 'alpha', false]
    ]) {
    const q = {
      field: 'text',
      op,
      value
    };
    assert.equal(matchesRow(r, {
      ...base,
      rules: [q]
    }), yes);
    assert.equal(matchesRow(r, {
      ...base,
      excludeRules: [q]
    }), !yes);
  }
});
test('empty exact text matches only an empty body, including media-only posts', () => {
  const base = {kind: 'all', media: 'all'};
  const rule = {field: 'text', op: 'eq', value: ''};
  for (const [text, expected] of [['', true], [' ', false], ['\n', false], ['hello', false], ['https://example.com/', false]]) {
    const row = {text, action: 'delete', reply: false, media: true};
    assert.equal(matchesRow(row, {...base, rules: [rule]}), expected);
    assert.equal(matchesRow(row, {...base, excludeRules: [rule]}), !expected);
  }
});
test('displayed body takes precedence over raw attachment URLs, including cached empty text', () => {
  const base = {kind: 'all', media: 'all'};
  const row = {id: '2092610242509242713', text: 'https://t.co/rnWEjiTCfr',
    displayText: '', action: 'delete', reply: false, media: true, quote: true};
  const blank = {field: 'text', op: 'eq', value: ''};
  assert.equal(matchesRow(row, {...base, rules: [blank]}), true);
  assert.equal(matchesRow(row, {...base, excludeRules: [blank]}), false);
  assert.equal(matchesRow(row, {...base, includes: ['t.co']}), false);
  assert.equal(matchesRow(row, {...base, rules: [{field: 'length', op: 'eq', value: '0'}]}), true);
  const visibleLink = {...row, displayText: 'https://example.com/'};
  assert.equal(matchesRow(visibleLink, {...base, rules: [blank]}), false);
  assert.equal(matchesRow(visibleLink, {...base, includes: ['example.com']}), true);
  assert.equal(matchesRow({...row, displayText: undefined}, {...base, rules: [blank]}), false);
  assert.equal(matchesRow({...row, text: undefined, displayText: undefined}, {...base, rules: [blank]}), false);
  assert.equal(sortPostRows([visibleLink, row], 'length', 'asc')[0], row);
});
test('FxTwitter cached entities fall back to visible body and keep X metadata authoritative', () => {
  const row = {external: true, displayText: '#今日のタワー #二つ目 @alice https://example.org/#fragment user@example.org',
    text: '#今日のタワー https://t.co/abc', hashtags: null, mentions: null};
  assert.equal(matchRule(row, {field: 'hashtags', op: 'eq', value: '今日のタワー'}), true);
  assert.equal(matchRule(row, {field: 'hashtags', op: 'eq', value: 'fragment'}), false);
  assert.equal(matchRule(row, {field: 'hashtagCount', op: 'eq', value: '2'}), true);
  assert.equal(matchRule(row, {field: 'mentions', op: 'eq', value: 'alice'}), true);
  assert.equal(matchRule(row, {field: 'mentionCount', op: 'eq', value: '1'}), true);
  assert.equal(matchRule({...row, hashtags: []}, {field: 'hashtagCount', op: 'eq', value: '0'}), true);
  assert.equal(matchRule({...row, external: false}, {field: 'hashtags', op: 'eq', value: '今日のタワー'}), true);
  assert.equal(matchRule({...row, displayText: ''}, {field: 'hashtagCount', op: 'eq', value: '0'}), true);
});
test('FxTwitter parses typed entity facets and falls back when missing', () => {
  const body = '😀 #今日のタワー @Alice';
  const t = {...fxPost, text: body, raw_text: {text: body, facets: [
    {type: 'hashtag', indices: [3, 10]},
    {type: 'mention', indices: [11, 17]}
  ]}};
  const row = parseFxPage({code: 200, results: [t]}, me).rows[0];
  assert.deepEqual(row.hashtags, ['今日のタワー']);
  assert.deepEqual(row.mentions, ['Alice']);
  const fallback = parseFxPage({code: 200, results: [{...fxPost, text: '#今日のタワー @alice'}]}, me).rows[0];
  assert.deepEqual(fallback.hashtags, ['今日のタワー']);
  assert.deepEqual(fallback.mentions, ['alice']);
});
test('Fx URL filters and counts distinguish no URLs from attachment links and preserve repeated links', () => {
  const empty = {external: true, displayText: '', text: 'https://t.co/abc', urls: null, media: true};
  const mixed = {external: true, displayText: 'https://example.com/ https://t.co/abc',
    urls: ['https://example.com/'], media: true};
  assert.equal(matchRule(empty, {field: 'urlCount', op: 'eq', value: '0'}), true);
  assert.equal(matchRule(empty, {field: 'lines', op: 'eq', value: '0'}), true);
  assert.equal(matchRule(mixed, {field: 'text', op: 'eq', value: 'https://example.com/'}), true);
  assert.equal(matchRule(mixed, {field: 'urlCount', op: 'eq', value: '1'}), true);
  const actual = parseFxPage({code: 200, results: [{...fxPost, text: 'https://example.com/ https://example.com/',
    raw_text: {text: 'https://t.co/a https://t.co/a https://t.co/media', facets: [
      {type: 'url', original: 'https://t.co/a', replacement: 'https://example.com/'},
      {type: 'url', original: 'https://t.co/a', replacement: 'https://example.com/'}
    ]}}]}, me).rows[0];
  assert.equal(actual.displayText, 'https://example.com/ https://example.com/');
  assert.equal(actual.urls.length, 2);
  assert.equal(matchRule({external: true, displayText: 'https://example.com/', urls: null},
    {field: 'urls', op: 'eq', value: 'https://example.com/'}), true);
  assert.equal(matchRule({lang: null}, {field: 'lang', op: 'eq', value: 'unknown'}), true);
  assert.equal(matchRule({lang: 'zxx'}, {field: 'lang', op: 'eq', value: 'unknown'}), false);
  assert.equal(matchRule({mentions: ['Alice']}, {field: 'mentions', op: 'eq', value: 'alice'}), true);
  assert.equal(matchRule({hashtags: ['Example']}, {field: 'hashtags', op: 'eq', value: 'example'}), true);
  assert.equal(matchRule({author: 'Alice'}, {field: 'author', op: 'eq', value: 'alice'}), true);
});
test('URL and other array string comparisons operate on each entry; language aliases', () => {
  const r = {
    urls: ['https://example.com/a'],
    mentions: ['alice'],
    lang: 'iw'
  };
  assert.equal(matchRule(r, {
    field: 'urls',
    op: 'prefix',
    value: 'https://example.com'
  }), true);
  assert.equal(matchRule(r, {
    field: 'urls',
    op: 'suffix',
    value: '/a'
  }), true);
  assert.equal(matchRule(r, {
    field: 'mentions',
    op: 'eq',
    value: 'alice'
  }), true);
  assert.equal(matchRule(r, {
    field: 'lang',
    op: 'eq',
    value: 'he'
  }), true);
});
test('coverage warning after broadening, interrupted or limited collection; no network', () => {
  const c = emptyCache(),
    now = Date.now(),
    j = plan({
      ...f,
      mode: 'normal'
    }, me)[0];
  assert.equal(coverageNotice(c, f, me, now), '');
  ingest(c, j, {
    rows: [],
    cursor: 'NEXT'
  }, now);
  assert.ok(coverageNotice(c, f, me, now));
  ingest(c, j, {
    rows: [],
    cursor: null
  }, now);
  assert.equal(coverageNotice(c, f, me, now), '');
  assert.ok(coverageNotice(c, {
    ...f,
    kind: 'all'
  }, me, now));
  assert.ok(coverageNotice(c, f, me, now + 900001));
  c.jobs[jobKey(j)].boundary = {
    kind: 'likes',
    min: 100
  };
  assert.ok(coverageNotice(c, f, me, now));
});
test('search-only coverage remains incomplete', () => {
  const c = emptyCache(), now = Date.now();
  const j = plan({...f, mode: 'search'}, me)[0];
  ingest(c, j, {rows: [], cursor: null}, now);
  assert.ok(coverageNotice(c, f, me, now));
});
test('completed FxTwitter public timeline clears coverage warning', () => {
  const c = emptyCache(), now = Date.now();
  const j = {op: 'FxPublic', vars: {userId: me.id, withReplies: true, routeRevision: 4}};
  const all = {...f, kind: 'all'};
  ingest(c, j, {rows: [], cursor: 'NEXT'}, now);
  assert.ok(coverageNotice(c, all, me, now));
  ingest(c, j, {rows: [], cursor: null}, now);
  for (const kind of ['all', 'posts', 'replies', 'reposts', 'nonreply', 'nonpost', 'nonrepost']) {
    assert.equal(coverageNotice(c, {...f, kind}, me, now), '');
  }
  assert.ok(coverageNotice(c, all, me, now + 900001));
  const state = c.jobs[jobKey(j)];
  state.unsupported = 1;
  assert.ok(coverageNotice(c, all, me, now));
  state.unsupported = 0;
  state.blocked = true;
  assert.ok(coverageNotice(c, all, me, now));
});
test('FxTwitter originals-only coverage does not cover replies or reposts', () => {
  const c = emptyCache(), now = Date.now();
  const j = {op: 'FxPublic', vars: {userId: me.id, withReplies: false, routeRevision: 4}};
  ingest(c, j, {rows: [], cursor: null}, now);
  assert.equal(coverageNotice(c, {...f, kind: 'posts'}, me, now), '');
  for (const kind of ['all', 'replies', 'reposts', 'nonreply', 'nonpost', 'nonrepost']) {
    assert.ok(coverageNotice(c, {...f, kind}, me, now));
  }
});

import {
  parseTweet,
  previewData,
  safePostUrl
} from '../src/core.mjs';
test(
  'X previews preserve filter text and expand exact short URLs, support photo and video thumbnails',
  () => {
    const t = tweet();
    t.details.full_text = 'test https://t.co/abc';
    t.details.entities = {
      urls: [{
        url: 'https://t.co/abc',
        expanded_url: 'https://example.com/article'
      }]
    };
    t.media_entities2 = [{
      type: 'photo',
      media_url_https: 'https://pbs.twimg.com/media/a.jpg'
    }, {
      type: 'video',
      media_url_https: 'https://pbs.twimg.com/ext_tw_video_thumb/b.jpg'
    }, {
      type: 'photo',
      media_url_https: 'https://other.example/track.png'
    }];
    const r = parseTweet(t, me);
    assert.equal(r.text, t.details.full_text);
    assert.equal(r.displayText, 'test https://example.com/article');
    assert.equal(r.previews.length, 2);
    assert.equal(r.previews[1].type, 'video');
    assert.equal(new URL(r.previews[0].src).searchParams.get('name'), 'small');
    assert.deepEqual(r.urls, ['https://example.com/article']);
  });
test('X compact entity arrays and attachment-only bodies are handled without losing ordinary URLs', () => {
  const t = legacyTweet();
  t.legacy.full_text = 'https://t.co/media';
  t.legacy.extended_entities = {media: [{type: 'photo', url: 'https://t.co/media',
    media_url_https: 'https://pbs.twimg.com/media/a.jpg'}]};
  const r = parseTweet(t, me);
  assert.equal(r.text, 'https://t.co/media');
  assert.equal(r.displayText, '');
  assert.deepEqual(r.urls, []);
  assert.deepEqual(r.hashtags, []);
  assert.deepEqual(r.mentions, []);
  assert.equal(matchRule(r, {field: 'text', op: 'eq', value: ''}), true);
  assert.equal(matchRule(r, {field: 'urlCount', op: 'eq', value: '0'}), true);
  t.legacy.full_text = '#今日のタワー https://t.co/link https://t.co/media';
  t.legacy.entities = {urls: [{url: 'https://t.co/link', expanded_url: 'https://example.org/'}]};
  const mixed = parseTweet(t, me);
  assert.equal(mixed.displayText, '#今日のタワー https://example.org/');
  assert.deepEqual(mixed.hashtags, ['今日のタワー']);
  assert.deepEqual(mixed.urls, ['https://example.org/']);
  t.legacy.full_text = '😀 https://t.co/media';
  t.legacy.display_text_range = [0, 1];
  t.legacy.entities = {};
  t.legacy.extended_entities = {media: [{type: 'photo', media_url_https: 'https://pbs.twimg.com/media/a.jpg'}]};
  assert.equal(parseTweet(t, me).displayText, '😀');
  assert.equal(matchRule({displayText: '#今日のタワー', hashtags: null},
    {field: 'hashtags', op: 'eq', value: '今日のタワー'}), true);
  assert.equal(matchRule({displayText: 'https://t.co/unknown', media: true, urls: null},
    {field: 'urlCount', op: 'eq', value: '0'}), null);
});
test('Fx previews from facets and media; reject unsafe image and URL values', () => {
  const t = {
    ...fxPost,
    text: 'test https://example.com/article',
    raw_text: {
      text: 'test https://t.co/abc',
      facets: [{
        type: 'url',
        original: 'https://t.co/abc',
        replacement: 'https://example.com/article'
      }]
    },
    media: {
      all: [{
        type: 'photo',
        url: 'https://pbs.twimg.com/media/a?format=jpg&name=orig'
      }, {
        type: 'gif',
        thumbnail_url: 'https://pbs.twimg.com/tweet_video_thumb/b.jpg'
      }, {
        type: 'photo',
        url: 'https://pbs.twimg.com.evil.example/a.jpg'
      }]
    }
  };
  const r = parseFxPage({
    code: 200,
    results: [t]
  }, me).rows[0];
  assert.equal(r.displayText, t.text);
  assert.equal(r.previews.length, 2);
  assert.deepEqual(r.urls, ['https://example.com/article']);
  assert.equal(safePostUrl('javascript:alert(1)'), null);
  assert.equal(safePostUrl('https://user:pass@example.com'), null);
  assert.equal(previewData('https://t.co/abc', [{
    url: 'https://t.co/abc',
    expanded_url: 'javascript:alert(1)'
  }]).displayText, 'https://t.co/abc');
});
test('Fx progress completes only at end and uses error state for HTTP failure', async () => {
  const a = await bridgeMock([{
    status: 200,
    body: {
      code: 200,
      results: [],
      cursor: {
        bottom: null
      }
    }
  }]);
  assert.equal(a.nodes.progress['data-state'], 'done');
  const b = await bridgeMock([{
    status: 404,
    body: {
      code: 404
    }
  }]);
  assert.equal(b.nodes.progress['data-state'], 'error');
});

test('write pacing uses requested intervals and never sends after stop', async () => {
  for (const [s, delay] of Object.entries({
      fast: 500,
      normal: 2000,
      slow: 3000,
      verySlow: 5000
    })) {
    let t = 0;
    const limit = makeLimiter(() => s, () => t, async ms => {
      t += ms
    });
    await limit(true);
    await limit(true);
    assert.equal(t, delay);
    await assert.rejects(limit(true, () => false));
  }
});
test('X read rate limit reports 429 and does not retry', async () => {
  const a = writeMock({}, {
    status: 429
  });
  await assert.rejects(a.client.timeline(me, plan(f, me)[0], null), /HTTP 429/);
  assert.equal(a.calls.length, 1);
});

import {
  rateLimitUntil,
  checkHttp
} from '../src/core.mjs';
const fxRepost = {
  ...fxPost,
  id: '202',
  author: {
    id: '20',
    screen_name: 'bob'
  },
  reposted_by: {
    id: '10',
    screen_name: 'alice'
  },
  created_timestamp: 1735689600
};
test(
  'Fx repost identifies actual reposter; uses original publication time when repost time is unknown',
  () => {
    const p = parseFxPage({
      code: 200,
      results: [fxRepost, {
        ...fxRepost,
        id: '203',
        reposted_by: {
          id: '20',
          screen_name: 'bob'
        }
      }, {
        ...fxRepost,
        id: '204',
        reposted_by: {
          id: '10',
          screen_name: 'wrong'
        }
      }]
    }, me);
    assert.equal(p.rows.length, 1);
    const r = p.rows[0];
    assert.equal(r.action, 'unrepost');
    assert.equal(r.ownerId, '10');
    assert.equal(r.authorId, '20');
    assert.equal(r.wrapperId, 'fx-repost:202');
    assert.equal(r.date, '2025-01-01T00:00:00.000Z');
    assert.equal(r.dateBasis, 'original');
    assert.equal(matchesRow(r, {
      kind: 'reposts',
      media: 'all'
    }), true);
    assert.equal(matchesRow(r, {
      kind: 'reposts',
      media: 'all',
      from: 0
    }), true);
    assert.equal(matchesRow(r, {
      kind: 'reposts',
      media: 'all',
      from: Date.parse('2025-02-01')
    }), false);
  });
test('Fx repost sends exactly one DeleteRetweet, with source ID; reject private and invalid keys',
  async () => {
    const r = parseFxPage({
      code: 200,
      results: [fxRepost]
    }, me).rows[0];
    const a = writeMock({
      data: {
        unretweet: {
          source_tweet_results: {
            result: {
              rest_id: '202'
            }
          }
        }
      }
    });
    await a.client.remove({
      ...me,
      protected: false
    }, r);
    assert.deepEqual(JSON.parse(a.calls[0].options.body), {
      variables: {
        source_tweet_id: '202'
      },
      queryId: id
    });
    await assert.rejects(a.client.remove({
      ...me,
      protected: true
    }, r));
    await assert.rejects(a.client.remove({
      ...me,
      protected: false
    }, {
      ...r,
      wrapperId: 'fx-repost:203'
    }));
    assert.equal(a.calls.length, 1);
  });
test('cross-source repost dedup preserves uncertain or completed record', () => {
  const c = emptyCache(),
    x = {
      op: 'UserRepostsTimeline',
      vars: {
        userId: '10'
      }
    },
    fx = {
      op: 'FxPublic',
      vars: {
        userId: '10'
      }
    },
    now = Date.now(),
    r = parseFxPage({
      code: 200,
      results: [fxRepost]
    }, me).rows[0];
  ingest(c, fx, {
    rows: [r],
    cursor: null
  }, now);
  ingest(c, x, {
    rows: [{
      ...repostRow,
      observedAt: now,
      date: '2025-02-01',
      pinned: false
    }],
    cursor: null
  }, now);
  assert.deepEqual(Object.keys(c.rows), ['102']);
  c.rows['102'].uncertain = true;
  ingest(c, fx, {
    rows: [r],
    cursor: null
  }, now + 900001);
  assert.equal(c.rows['102'].uncertain, true);
  assert.equal(Object.keys(c.rows).length, 1);
});
test('rate limit honors Retry-After and reset, never invents missing time', () => {
  const now = Date.now(),
    h = new Headers({
      'retry-after': '120',
      'x-rate-limit-reset': String(Math.ceil((now + 180000) / 1000))
    });
  assert.ok(rateLimitUntil(h, now) >= now + 180000);
  assert.equal(rateLimitUntil(new Headers(), now), null);
  assert.equal(rateLimitUntil(new Headers({
    'retry-after': 'bad'
  }), now), null);
  assert.throws(() => checkHttp({
    status: 429,
    headers: h
  }, 'Viewer'), e => e.rateLimited && e.service === 'X API' && e.retryAt >= now + 180000);
});
test('Fx bridge honors Retry-After and then resumes', async () => {
  const {messages, requests, starts} = await bridgeMock([
    {status: 429, body: {code: 429}, headers: new Headers({'retry-after': '2'})},
    {status: 200, body: {code: 200, results: []}}
  ]);
  assert.equal(requests.length, 2);
  assert.ok(starts[1] - starts[0] >= 2000);
  assert.equal(messages.find(m => m.type === 'XC_FX_WAIT').retryAt, starts[0] + 2000);
  assert.equal(messages.at(-1).type, 'XC_FX_DONE');
});
test('Fx bridge cancellation during rate-limit wait sends no more requests', async () => {
  const {messages, requests} = await bridgeMock([
    {status: 429, body: {code: 429}}
  ], {stopOnWait: true});
  assert.equal(requests.length, 1);
  assert.equal(messages.at(-1).type, 'XC_FX_DONE');
  assert.equal(messages.at(-1).reason, 'stop');
});

import {
  repostDateNotice
} from '../src/cache.mjs';
test('date warning only with temporal rules and a cached Fx repost, even outside displayed results',
  () => {
    const c = emptyCache(),
      r = parseFxPage({
        code: 200,
        results: [fxRepost]
      }, me).rows[0];
    c.rows[r.wrapperId] = r;
    assert.equal(repostDateNotice(c, {
      kind: 'all'
    }, me), '');
    for (const field of ['time', 'age', 'month', 'weekday', 'hour'])
      for (const key of ['rules', 'excludeRules']) assert.match(repostDateNotice(c, {
        [key]: [{
          field
        }]
      }, me), /元投稿の日時/);
    assert.match(repostDateNotice(c, {
      from: 1
    }, me), /元投稿の日時/);
    assert.equal(repostDateNotice(c, {
      rules: [{
        field: 'likes'
      }]
    }, me), '');
    r.done = true;
    assert.equal(repostDateNotice(c, {
      from: 1
    }, me), '');
  });
test('preserve known X repost timestamp when newer Fx data replaces a stale row', () => {
  const c = emptyCache(),
    now = Date.now(),
    x = {
      op: 'UserRepostsTimeline',
      vars: {
        userId: '10'
      }
    },
    fx = {
      op: 'FxPublic',
      vars: {
        userId: '10'
      }
    },
    r = parseFxPage({
      code: 200,
      results: [fxRepost]
    }, me).rows[0];
  ingest(c, x, {
    rows: [{
      ...repostRow,
      observedAt: now - 900001,
      date: '2025-02-01T00:00:00.000Z'
    }],
    cursor: null
  }, now - 900001);
  ingest(c, fx, {
    rows: [r],
    cursor: null
  }, now);
  const row = c.rows[r.wrapperId];
  assert.equal(row.date, '2025-02-01T00:00:00.000Z');
  assert.equal(row.dateBasis, 'repost');
  assert.equal(row.knownWrapperId, '102');
  ingest(c, fx, {
    rows: [r],
    cursor: null
  }, now + 1);
  assert.equal(c.rows[r.wrapperId].dateBasis, 'repost');
});

import {
  beginCollection,
  reconcileRefresh
} from '../src/cache.mjs';
const refRow = (id, date, extra = {}) => ({
  id,
  wrapperId: id,
  ownerId: '10',
  authorId: '10',
  author: 'alice',
  action: 'delete',
  reply: false,
  text: 'alpha',
  date,
  observedAt: 1,
  pinned: false,
  ...extra
});
const refFilter = {
  kind: 'posts',
  media: 'all',
  rules: [{
    field: 'text',
    op: 'contains',
    value: 'alpha'
  }]
};
const refJob = {
  op: 'UserOriginalsTimeline',
  vars: {
    userId: '10',
    count: 20
  }
};
const refNow = Date.parse('2025-02-01');
const refreshRows = [refRow('11', '2025-01-10'), refRow('12', '2025-01-01')];

function refCache() {
  const c = emptyCache();
  for (const r of [refRow('13', '2025-01-05'), refRow('14', '2024-12-01'), refRow('15',
      '2025-01-05', {
        text: 'other'
      }), refRow('16', '2025-01-05', {
      uncertain: true
    }), refRow('17', '2025-01-05', {
      done: true
    }), refRow('18', '2025-01-05', {
      pinned: true
    }), refRow('19', '2025-01-05', {
      reply: true
    }), refRow('20', '2025-01-20')]) c.rows[r.wrapperId] = r;
  return c;
}
test('explicit refresh starts a complete job again; resumes valid incomplete cursor', () => {
  const c = emptyCache();
  ingest(c, refJob, {
    rows: refreshRows,
    cursor: 'NEXT'
  }, refNow);
  assert.equal(beginCollection(c, refJob, refNow + 1).cursor, 'NEXT');
  ingest(c, refJob, {
    rows: [],
    cursor: null,
    terminated: true
  }, refNow + 2);
  assert.equal(beginCollection(c, refJob, refNow + 3), null);
  assert.equal(Object.keys(c.rows).length, 2);
});
test(
  'reconciliation removes only missing matching own rows in confirmed chronological coverage, never on X',
  () => {
    const c = refCache();
    ingest(c, refJob, {
      rows: [refreshRows[0]],
      cursor: 'NEXT'
    }, refNow);
    assert.equal(reconcileRefresh(c, refJob, refFilter, me, {
      confirmedEnd: true
    }), 0);
    ingest(c, refJob, {
      rows: [refreshRows[1]],
      cursor: null,
      terminated: true
    }, refNow + 1);
    assert.equal(reconcileRefresh(c, refJob, refFilter, me, {
      confirmedEnd: true
    }), 2);
    assert.ok(!c.rows['13'] && !c.rows['20']);
    for (const id of ['11', '12', '14', '15', '16', '17', '18', '19']) assert.ok(c.rows[id]);
    ingest(c, refJob, {
      rows: [refRow('13', '2025-01-05')],
      cursor: null
    }, refNow + 2);
    assert.ok(c.rows['13']);
  });
test(
  'no reconciliation on search/media, incomplete/error, unsupported, empty or out-of-order results',
  () => {
    for (const [job, p, end] of [
        [{
          ...refJob,
          op: 'SearchTimeline'
        }, {
          rows: refreshRows,
          cursor: null
        }, true],
        [{
          ...refJob,
          op: 'UserPhotoTimeline'
        }, {
          rows: refreshRows,
          cursor: null
        }, true],
        [refJob, {
          rows: refreshRows,
          cursor: 'NEXT'
        }, true],
        [refJob, {
          rows: refreshRows,
          cursor: null
        }, false],
        [refJob, {
          rows: refreshRows,
          cursor: null,
          unsupported: 1
        }, true],
        [refJob, {
          rows: [],
          cursor: null
        }, true],
        [refJob, {
          rows: [...refreshRows].reverse(),
          cursor: null
        }, true]
      ]) {
      const c = refCache();
      ingest(c, job, p, refNow);
      assert.equal(reconcileRefresh(c, job, refFilter, me, {
        confirmedEnd: end
      }), 0);
      assert.ok(c.rows['13']);
    }
  });
test('Fx reconciliation covers own posts from either source and missing newest posts', () => {
  const c = emptyCache();
  const job = {op: 'FxPublic', vars: {userId: '10', withReplies: true}};
  const rows = [
    refRow('13', '2025-01-05', {external: true}),
    refRow('14', '2025-01-05'),
    refRow('15', '2025-01-05', {external: true, action: 'unrepost', wrapperId: 'fx-repost:15', dateBasis: 'original'}),
    refRow('16', '2025-01-20', {external: true}),
    refRow('17', '2024-12-01'),
    refRow('18', '2025-02-02'),
    refRow('19', '2025-01-05', {reply: true}),
    refRow('20', '2025-01-05', {reply: null})
  ];
  for (const r of rows) c.rows[r.wrapperId] = r;
  ingest(c, job, {rows: refreshRows.map(r => ({...r, external: true})), cursor: null}, refNow);
  assert.equal(reconcileRefresh(c, job, {kind: 'all', media: 'all'}, me, {confirmedEnd: true}), 5);
  for (const id of ['13', '14', '16', '19', '20']) assert.ok(!c.rows[id]);
  for (const id of ['fx-repost:15', '17', '18', '11', '12']) assert.ok(c.rows[id]);
});
test('cached old owned post can be deleted without a new detail request', async () => {
  const a = writeMock({
    data: {
      delete_tweet: {
        tweet_results: {}
      }
    }
  });
  await a.client.remove(me, refRow('13', '2025-01-05', {
    observedAt: 0
  }));
  assert.equal(a.calls.length, 1);
  assert.equal(JSON.parse(a.calls[0].options.body).variables.tweet_id, '13');
});
test(
  'partial chronological refresh removes only missing matching rows above the oldest timestamp and retains resume state',
  () => {
    const c = refCache();
    c.rows['21'] = refRow('21', '2025-01-01');
    ingest(c, refJob, {
      rows: refreshRows,
      cursor: 'NEXT'
    }, refNow);
    assert.equal(reconcileRefresh(c, refJob, refFilter, me, {
      partial: true
    }), 2);
    assert.ok(!c.rows['13'] && !c.rows['20']);
    for (const id of ['11', '12', '14', '15', '16', '17', '18', '19', '21']) assert.ok(c.rows[
    id]);
    assert.equal(beginCollection(c, refJob, refNow + 1).cursor, 'NEXT');
    ingest(c, refJob, {
      rows: [refRow('22', '2024-12-15')],
      cursor: null,
      terminated: true
    }, refNow + 2);
    assert.equal(reconcileRefresh(c, refJob, refFilter, me, {
      confirmedEnd: true
    }), 1);
    assert.ok(!c.rows['21'] && c.rows['14']);
  });
test('partial reconciliation rejects ambiguous ordering, unsupported results and searches', () => {
  for (const [job, page] of [
      [refJob, {
        rows: [...refreshRows].reverse(),
        cursor: 'NEXT'
      }],
      [refJob, {
        rows: refreshRows,
        cursor: 'NEXT',
        unsupported: 1
      }],
      [{
        ...refJob,
        op: 'SearchTimeline'
      }, {
        rows: refreshRows,
        cursor: 'NEXT'
      }],
      [refJob, {
        rows: [],
        cursor: 'NEXT'
      }]
    ]) {
    const c = refCache();
    ingest(c, job, page, refNow);
    assert.equal(reconcileRefresh(c, job, refFilter, me, {
      partial: true
    }), 0);
    assert.ok(c.rows['13']);
  }
});
import {
  resumableCollection,
  prepareCollection
} from '../src/cache.mjs';
test('resume is scoped to the exact unexpired operation and query; restart preserves rows', () => {
  const c = refCache();
  ingest(c, refJob, {
    rows: refreshRows,
    cursor: 'NEXT'
  }, refNow);
  const other = {
    ...refJob,
    vars: {
      ...refJob.vars,
      count: 40
    }
  };
  assert.equal(resumableCollection(c, refJob, refNow + 1), true);
  assert.equal(resumableCollection(c, other, refNow + 1), false);
  assert.equal(resumableCollection(c, refJob, refNow + 16 * 60 * 1000), false);
  prepareCollection(c, [refJob], true, refNow + 1);
  assert.equal(beginCollection(c, refJob, refNow + 1).cursor, 'NEXT');
  prepareCollection(c, [refJob], false, refNow + 1);
  assert.equal(beginCollection(c, refJob, refNow + 1), null);
  assert.ok(c.rows['11'] && c.rows['13']);
});
test('Fx partial originals-only refresh reconciles both sources but preserves replies, ambiguous boundary and seen IDs', () => {
  const c = refCache();
  const job = {op: 'FxPublic', vars: {userId: '10', withReplies: false}};
  c.rows['21'] = refRow('21', '2025-01-01');
  c.rows['22'] = refRow('22', '2025-01-05', {reply: null});
  c.rows['11'] = refRow('11', '2025-01-10', {observedAt: refNow - 1});
  ingest(c, job, {rows: refreshRows.map(r => ({...r, external: true})), cursor: 'NEXT'}, refNow);
  assert.equal(reconcileRefresh(c, job, refFilter, me, {partial: true}), 2);
  assert.ok(!c.rows['13'] && !c.rows['20']);
  for (const id of ['11', '12', '14', '15', '16', '17', '18', '19', '21', '22']) assert.ok(c.rows[id]);
});

import { sortPostRows } from '../src/core.mjs';

test('sorts the full list by date, metrics or text length, without mutating it', () => {
  const rows = [
    {id: '1', date: '2025-01-01T00:00:00Z', likes: 0, text: 'abc'},
    {id: '2', date: '2025-01-03T00:00:00Z', likes: null, text: ''},
    {id: '3', date: '2025-01-02T00:00:00Z', likes: 10, text: 'a'},
    {id: '4', date: null, likes: 10, text: 'ab'}
  ];
  const ids = (field, direction) => sortPostRows(rows, field, direction).map(r => r.id);
  assert.deepEqual(ids('date', 'desc'), ['2', '3', '1', '4']);
  assert.deepEqual(ids('date', 'asc'), ['1', '3', '2', '4']);
  assert.deepEqual(ids('likes', 'desc'), ['3', '4', '1', '2']);
  assert.deepEqual(ids('likes', 'asc'), ['1', '3', '4', '2']);
  assert.deepEqual(ids('length', 'asc'), ['2', '3', '4', '1']);
  assert.deepEqual(rows.map(r => r.id), ['1', '2', '3', '4']);
});
