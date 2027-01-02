# API reference

Swagger UI: /api-docs; OpenAPI JSON: /api-docs.json. All application endpoints use /api/v1. Auth is held in the jm_access and jm_refresh HTTP-only cookies. Admin transaction POSTs require Idempotency-Key.

Public routes: GET /public/products, /public/products/:id, /public/categories, /public/featured-products, /public/shop; POST /public/inquiries.
Auth routes: POST /auth/register, /auth/login, /auth/login/verify-otp, /auth/login/resend-otp, /auth/refresh, /auth/logout, /auth/change-password, /auth/forgot-password, /auth/reset-password; GET /auth/me. Login verifies the password and selected role. Admins receive a session directly; Public accounts must confirm an emailed code first. POST /auth/login/verify-otp issues cookies only after a valid, unexpired, single-use code is confirmed. Codes expire after 10 minutes, allow five attempts, and can be resent after 30 seconds.
Password reset email is sent with the Resend HTTPS API. Production configuration uses the server-only `RESEND_API_KEY` and `EMAIL_FROM` variables; local development without these values logs a preview reset URL instead of sending mail.
Customer routes: profile, dashboard, quotation request/actions, invoices, payments, credits. Reads are scoped to the logged-in user.
Admin routes: dashboard, products (including managed image uploads and Excel import preview/import/export), categories, suppliers, purchases and purchase returns, sales, sales returns/cancellation, returns, quotation-requests, customers and approved account linking, opening customer credits and payments, expenses, profit-loss, settings, stock movements/adjustments, inquiries, backup export/preview/restore and audit-logs.

`POST /auth/login` accepts an optional `role` value of `ADMIN` or `PUBLIC`. When supplied, it must match the stored account role; it never changes or grants a role. `POST /auth/register` always creates `PUBLIC` accounts. The first Admin is provisioned with `npm run admin:init`.

Errors return { error: { code, message, details? } }. Lists return { data, meta }. Customer sale serializers omit unit cost and all profit fields.

Admin estimate routes: GET/POST /admin/estimates, PATCH /admin/estimates/:id, POST /admin/estimates/:id/convert. Drafts do not reserve stock; conversion atomically creates a sale and deducts stock.

PDF downloads: Admin GET /admin/sales/:id/pdf, /admin/estimates/:id/pdf and /admin/quotation-requests/:id/pdf. Customer GET /customer/invoices/:id/pdf and /customer/quotations/:id/pdf (quoted status only). Customer PDF routes enforce ownership.

Backup restore accepts the app's `schemaVersion: 1` JSON export. Preview it with POST /admin/backup/preview. POST /admin/backup/restore requires the exact confirmation phrase `RESTORE JAMADAR MOTORS` and replaces business records in a MongoDB transaction while retaining authentication accounts.

Product Excel workbooks use the template returned by GET /admin/products/export.xlsx. POST /admin/products/import/preview validates a workbook without writing; POST /admin/products/import applies it transactionally. Existing SKU rows update product details and record any stock difference as an adjustment movement.

POST /admin/products/images accepts one JPEG, PNG, or WebP file up to 8 MB and returns a public `/uploads/products/...` path. The upload directory is persistent file storage and should be backed up separately from MongoDB JSON exports.

POST /admin/customers/:id/link-account requires an Admin, an exact email match, and an active PUBLIC account. An unused registration profile can be merged into the selected offline customer record; profiles with financial history are rejected for manual review. POST /admin/customer-credits creates a separately tracked opening balance. POST /admin/payments accepts exactly one `saleId` or `creditId` and applies the payment to that balance.

Admin report downloads: GET /admin/reports/{inventory|sales|purchases|gst|profit-loss|expenses|credits|stock|stock-statement}.{xlsx|csv}. Date filters use optional `from` and `to` query values in YYYY-MM-DD format. CSV text values beginning with spreadsheet formula markers are escaped. The stock statement includes period opening, inbound, outbound, closing, current stock, and a ledger reconciliation status.

Legacy migration is an offline CLI rather than an HTTP route: `npm run migrate:legacy -- --file <export.json>` prints a dry-run summary, and adding `--apply` writes records transactionally. Imported rows carry legacy IDs for repeat-safe imports.
