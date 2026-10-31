# Facebook Messenger ordering: setup guide

Customers message your Facebook Page, the bot collects their order, and after they tap **CONFIRM** it creates a normal Orderly order (source `facebook`, pay on delivery) that shows up in **Admin > Orders**.

**Status of this feature:** the code is written and its logic is unit-tested (`npm test`), and the webhook endpoint was checked locally (verification, signature check). It has **NOT** been tested against real Meta servers or a real Page: you must do the checks in section 7 before relying on it.

## 1. What you need
- A Facebook **Page** for the restaurant, and a Facebook account that is its admin.
- A **Meta developer account** (developers.facebook.com) and a **Meta app** (type: Business).
- Your Orderly site deployed on a public **https** address (Vercel). Meta cannot call `localhost`.

## 2. Environment variables (Vercel > Project > Settings > Environment Variables)
| Name | Where to get it |
|---|---|
| `FACEBOOK_APP_SECRET` | Meta App Dashboard > App settings > Basic > App secret |
| `FACEBOOK_PAGE_ACCESS_TOKEN` | Meta App Dashboard > Messenger > API setup > connect your Page > Generate token |
| `FACEBOOK_VERIFY_TOKEN` | You invent it: a long random text. Use the same text in step 4 |
| `FACEBOOK_PAGE_ID` | optional, your Page ID (events from other Pages are then ignored) |
| `FACEBOOK_GRAPH_VERSION` | optional, default `v25.0` |
| `NEXT_PUBLIC_SITE_URL` | your site, e.g. `https://orderly73.vercel.app` |

After adding or changing variables you must **Redeploy**. Never put these values in code, in Git, or in a chat message.
Generate a verify token with: `openssl rand -hex 24` (or any password generator).

## 3. Meta app
1. developers.facebook.com > My Apps > Create App > "Other" > **Business**.
2. Add the **Messenger** product.
3. Messenger > API setup > **Add or remove Pages** > select your Page. Generate the Page access token and copy it into `FACEBOOK_PAGE_ACCESS_TOKEN`.
4. App settings > Basic: copy the **App secret** into `FACEBOOK_APP_SECRET`. Also fill in the **Privacy Policy URL** (required to take the app live) and an app icon.

## 4. Webhook
1. Messenger > API setup > **Configure webhooks** (or Webhooks product > Page).
2. Callback URL: `https://YOUR-SITE/api/webhooks/messenger`
3. Verify token: the exact text you saved in `FACEBOOK_VERIFY_TOKEN`.
4. Press **Verify and save**. (Your site must already be redeployed with the variables, otherwise this fails.)
5. Under the Page, **subscribe** to these fields: `messages`, `messaging_postbacks`.
   (Optional: `message_echoes` is NOT needed; echoes are ignored anyway.)

## 5. Permissions and who can use it (important)
- `pages_messaging` is the permission the bot uses to send and receive messages.
- **Standard access** (no review): the bot only works for people who have a **role on your Meta app** (admins, developers, testers). Use this to test: add your own Facebook account (and a friend) as testers.
- **Advanced access**: needed so ordinary customers can use the bot. It requires Meta **App Review** for `pages_messaging`, a published (Live) app, a Privacy Policy URL and, usually, **Business Verification**. Review can take days or weeks and Meta may ask for a screencast of the flow. Until it is approved, customers who are not on the app will not get bot replies.
- The bot replies only inside Meta's **24-hour window** after the customer's last message. It does not send promotional messages and cannot message people who never wrote to your Page. Order-status updates after 24 hours are not sent.

## 6. After deploying
1. Sign in to Orderly admin > **Messenger**. All five lines should show a green tick.
2. Press **Check connection with Meta**: it should show your Page name, and say the app is subscribed to "messages".
3. Press **Set Get Started button & menu** (sets the Get Started button, greeting and the menu on the Page's Messenger).

## 7. Test checklist (do these yourself)
1. Message your Page from a tester account, send `hi`: you should get the welcome message.
2. Send `menu`, then `2 chicken burger, 1 coke` (use your own product names).
3. Tap **Checkout**, give name, a mobile number (01XXXXXXXXX), address, tap **Skip**.
4. Check the summary total, tap **Confirm order**. Expect: "Order placed" + order number.
5. Admin > Orders: the order appears with source **facebook**. Tracked stock went down.
6. Tap **Confirm order** again / send the same message twice quickly: no second order.
7. Send a photo: you get "I can only read text messages".
8. Send nonsense 3 times: bot hands over, chat appears in Admin > Messenger as waiting. Reply from the Page inbox (Meta Business Suite), press **Handled**.
9. Admin > POS / Manual order > Order source "Facebook": enter an order by hand.

## 8. How it behaves
- The order is created only after the customer confirms. Prices, availability, stock and the delivery fee are re-checked on the server at that moment; if the total changed, the customer must confirm again.
- Payment is **cash on delivery** only (no online payment inside Messenger).
- Retried or duplicate webhook deliveries are ignored (each event is remembered for 7 days; each confirmation has a unique order key).
- Requests without a valid `X-Hub-Signature-256` are rejected with 401.
- A half-finished order is dropped after 12 hours of silence. Conversation records are deleted after 90 days without messages.
- The delivery fee, free-delivery threshold and minimum order come from Admin > Settings. "Pause online ordering" only affects the website, not Messenger.

## 9. Troubleshooting
| Problem | Likely cause |
|---|---|
| "Verify and save" fails | Variables not set / not redeployed, or verify token text differs |
| Webhook verified but no messages arrive | Page not subscribed to `messages`; app in Development mode and sender is not a tester; wrong `FACEBOOK_PAGE_ID` |
| Messages arrive, bot never replies | Invalid/expired Page token (use Check connection); sender outside the 24-hour window; Standard access and sender has no role on the app |
| Everything returns 401 | `FACEBOOK_APP_SECRET` wrong, or it was reset in Meta and not updated in Vercel |
| Vercel logs show "Meta Graph API: ..." | The text after it is Meta's own explanation |

## 10. Security notes
- If an App Secret or token was ever pasted into a chat, email or Git: **reset it** (App settings > Basic > App secret > Reset; regenerate the Page token) and update Vercel. Anyone with the App Secret can forge webhook calls and create fake orders.
- Prefer a long-lived or system-user Page token so the bot does not stop when a person's login changes.
