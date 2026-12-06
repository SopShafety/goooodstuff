# Direct-to-Host Static PromptPay with Slip Upload for MVP

For the Thailand production MVP, guests pay directly to a host's uploaded static PromptPay QR and submit a bank transfer slip rather than routing funds through a platform payment gateway, while Card payments are deferred to Phase 2. This lets Goooodstuff launch with zero payment-gateway MDR fees, zero Thai payment-facilitator/escrow licensing overhead, and immediate payouts to independent hosts.

## Considered Options

- **Platform Payment Gateway (Omise / 2C2P / Stripe Thailand)**: Provides dynamic amount-locked PromptPay QRs, instant webhook confirmation, Credit/Debit Card support, automated commission splits, and programmatic 24-hour refunds. Rejected for MVP due to merchant underwriting lead time, gateway fees, and escrow/payout compliance complexity before product-market fit.

## Consequences

- Bookings paid via PromptPay cannot auto-confirm on scan alone and require a `Pending Verification` step (slip check / host confirmation).
- Goooodstuff does not hold guest funds, so cancellations and refunds cannot be executed programmatically by the platform and require host-side refund handling.
- Credit/Debit Card checkout is hidden or deferred until Phase 2 gateway integration.
