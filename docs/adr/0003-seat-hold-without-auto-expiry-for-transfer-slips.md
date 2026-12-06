# Seat Hold Without Auto-Expiry for Uploaded Transfer Slips

When a guest uploads a PromptPay transfer slip, Goooodstuff immediately reserves the requested seats in the session (`Pending Verification`) and never auto-cancels the booking on a timer, even if the host is slow to review it. Because Thai PromptPay transfers are irreversible bank pushes, auto-expiring an unreviewed slip could release seats that a guest has already paid real money for.

## Considered Options

- **24-hour TTL auto-expiry on `Pending Verification` bookings**: Automatically frees seats if a host does not respond in time, but risks double-booking a session after the first guest has already transferred funds.
- **No seat hold until host approval**: Keeps seats open while unverified, but allows two guests to pay for the final seat concurrently.

## Consequences

- Anti-abuse is enforced by capping each user to at most one active `Pending Verification` booking per session, and releasing seats immediately when a host rejects a slip.
- Unreviewed slips older than 12 hours are surfaced as overdue in Host Studio and trigger host reminder emails.
