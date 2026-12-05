# Privacy

[日本語](PRIVACY.md)

X API retrieval and deletion take place on X. Authentication information is not sent to the distribution site or FxTwitter. API definitions are extracted from the currently loaded `abs.twimg.com` JavaScript without executing downloaded code.

When public retrieval is selected, the public account ID and handle are sent to the distribution site's bridge, which requests public posts from FxTwitter and returns them to the X tab. Private accounts and accounts whose visibility is unknown cannot use this mode. Public post ownership or repost attribution is checked locally; no additional X API request is made per post for verification.

Posts, cursors, settings and API definitions are stored in IndexedDB and can be cleared through the tool. Deletion requires user selection and explicit confirmation. Requests with unknown outcomes are not automatically retried.

Image previews may contact `pbs.twimg.com`. External links are opened only on request, and shortened URLs are not resolved by additional requests.

The distribution, terms and privacy pages include Google Analytics tags, and Google AdSense tags when advertising is enabled. The in-X tool and FxTwitter bridge do not. See the website privacy policy for further details.
