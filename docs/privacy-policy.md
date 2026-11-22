# Privacy Policy

Blurt ("the app") is a personal thought-capture tool. This policy explains what
data the app handles and how that data is stored. It is written in plain
language.

## What the app does

You type thoughts and save them to your own device. When synced, thoughts are
sent to the Blurt server and stored there.

## What data the server stores

When you create an account, the server stores:

- Your account email address.
- A password hash (Argon2id) — the plain password is never stored.
- Sessions and refresh tokens, used to keep you signed in.
- Thoughts you save and sync.
- The sync change log that records sync activity.
- Password reset records (codes and attempt state).

## What the app does not do

- In v1, thoughts synced to the server are **stored server-side in plain,
  readable form**. They are not end-to-end encrypted at the server.

- The app does not include third-party analytics or advertising SDKs, and does
  not share your data with anyone.

## Storage and encryption

- Native client: the local copy is encrypted on your device (SQLCipher) and the
  key is kept in your device keychain; the synced copy is what the server stores.
- Web client: the app is server-backed and does not keep an encrypted local
  corpus like the native app; it relies on server-synced data.

## Local storage

The native client keeps an encrypted local store (SQLCipher) on your device
and an outbox for thoughts not yet synced. Secrets such as the refresh token and
sync sequence are kept in the device keychain.

## Retention

Data is kept only as long as needed for the feature to work: thoughts remain
until you delete your account; sessions remain until they expire or you revoke
or delete them; reset records remain until used or expired.

## Deletion

You can delete your account from Settings. Account deletion:

- requires your current password,
- deletes your thoughts, sessions, password reset records, sync changes, and
  account record on the server,
- wipes the local encrypted store and signs you out on the device.

Deleting the account removes the associated data. Export is always
user-initiated while the account exists.

## Contact

Questions about this policy can be raised through the app's support channels.
