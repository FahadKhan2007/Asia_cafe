const buildOpenApiSpec = () => ({
  openapi: '3.0.3',
  info: {
    title: 'ASIA CAFE — Enterprise Restaurant Ecosystem API',
    version: '2.0.0',
    description:
      'Complete REST API documentation covering Storefront Ordering, POS Register, Kitchen KDS, Delivery GPS & OTP, CRM & Gift Cards, AI Recommendations & Meal Deal Builder, HR & Payroll, Multi-Branch Franchises, Inventory & Financial Analytics.'
  },
  servers: [{ url: '/api', description: 'API Base Path' }],
  paths: {
    '/health': { get: { summary: 'Health & Cache/Queue telemetry', responses: { 200: { description: 'Healthy' } } } },
    '/auth/register': { post: { summary: 'Register customer with PK phone validation & referral code', responses: { 201: { description: 'Created' } } } },
    '/auth/login': { post: { summary: 'Authenticate with 2FA & brute-force lockout protection', responses: { 200: { description: 'JWT & Cookie set' } } } },
    '/auth/sessions': { get: { summary: 'List active device sessions', responses: { 200: { description: 'Session list' } } } },
    '/auth/verify/send-email-otp': { post: { summary: 'Send Email OTP verification code', responses: { 200: { description: 'Status' } } } },
    '/auth/verify/send-phone-otp': { post: { summary: 'Send Phone OTP verification code', responses: { 200: { description: 'Status' } } } },
    '/categories': { get: { summary: 'List active food categories (16 seeded)', responses: { 200: { description: 'Categories' } } } },
    '/products': { get: { summary: 'Search, filter & paginate menu items (160 seeded)', responses: { 200: { description: 'Products' } } } },
    '/orders': { post: { summary: 'Place delivery, pickup, or scheduled order in integer paisas', responses: { 201: { description: 'Created' } } } },
    '/orders/track/{orderNumber}': { get: { summary: 'Live order tracking + rider GPS + customer OTP (masked)', responses: { 200: { description: 'Tracking state' } } } },
    '/payments/config': { get: { summary: 'Configured Pakistan gateways status (Safepay, PayFast, JazzCash, Easypaisa)', responses: { 200: { description: 'Provider flags' } } } },
    '/pos/session/open': { post: { summary: 'Open POS cashier shift with float', responses: { 201: { description: 'Shift opened' } } } },
    '/pos/orders': { post: { summary: 'Create POS counter order & sync Kitchen KDS', responses: { 201: { description: 'POS Order created' } } } },
    '/pos/tables': { get: { summary: 'List dining hall tables & status', responses: { 200: { description: 'Tables' } } } },
    '/staff/deliveries/{id}/location': { post: { summary: 'Rider real-time GPS coordinate update', responses: { 200: { description: 'Broadcasted' } } } },
    '/crm/segments': { get: { summary: 'Customer LTV & tier segmentation (VIP, Frequent, At-Risk, New)', responses: { 200: { description: 'Segments' } } } },
    '/crm/gift-cards': { post: { summary: 'Purchase/issue digital PKR gift card', responses: { 201: { description: 'Issued' } } } },
    '/crm/campaigns/{id}/send': { post: { summary: 'Dispatch marketing campaign respecting opt-outs', responses: { 200: { description: 'Stats' } } } },
    '/recommendations': { get: { summary: 'AI + behavioral personalized dish recommendations', responses: { 200: { description: 'Recommended items' } } } },
    '/meal-deals/calculate': { post: { summary: 'Calculate custom combo meal discount server-side', responses: { 200: { description: 'Quote' } } } },
    '/hr/attendance/clock-in': { post: { summary: 'Employee attendance clock-in', responses: { 201: { description: 'Recorded' } } } },
    '/hr/payroll/generate': { post: { summary: 'Generate monthly PKR payroll slips', responses: { 201: { description: 'Generated' } } } },
    '/branches': { get: { summary: 'List restaurant branches & franchise plans', responses: { 200: { description: 'Branches' } } } },
    '/branches/analytics/comparison': { get: { summary: 'Branch-wise revenue & AOV comparison', responses: { 200: { description: 'Comparison metrics' } } } },
    '/inventory/expiring': { get: { summary: 'List inventory batches expiring soon', responses: { 200: { description: 'Batches' } } } },
    '/inventory/transfers': { post: { summary: 'Initiate inter-branch stock transfer', responses: { 201: { description: 'Transfer queued' } } } },
    '/inventory/reconcile': { post: { summary: 'Record physical cycle stock reconciliation', responses: { 201: { description: 'Reconciled' } } } },
    '/expenses/profit-summary': { get: { summary: 'Gross Profit, COGS, Expenses & Estimated vs Verified Net Profit', responses: { 200: { description: 'P&L Summary' } } } }
  }
});

const swaggerHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ASIA CAFE — API Reference (OpenAPI 3.0)</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #0f172a; color: #f8fafc; padding: 2rem; }
    .card { max-width: 960px; margin: auto; background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 2rem; }
    h1 { color: #f59e0b; margin-top: 0; }
    code { background: #0f172a; padding: 2px 6px; border-radius: 6px; color: #fca5a5; }
    table { width: 100%; border-collapse: collapse; margin-top: 1.5rem; font-size: 13px; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #334155; }
    th { color: #f59e0b; text-transform: uppercase; font-size: 11px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>ASIA CAFE — Enterprise V2.0 API Docs</h1>
    <p>OpenAPI JSON Schema available at <a href="/api/docs.json" style="color:#f59e0b">/api/docs.json</a></p>
    <div id="routes">Loading OpenAPI endpoints...</div>
  </div>
  <script>
    fetch('/api/docs.json').then(r => r.json()).then(spec => {
      const rows = Object.entries(spec.paths).map(([p, methods]) =>
        Object.entries(methods).map(([m, info]) =>
          '<tr><td><code>' + m.toUpperCase() + '</code></td><td><code>/api' + p + '</code></td><td>' + (info.summary || '') + '</td></tr>'
        ).join('')
      ).join('');
      document.getElementById('routes').innerHTML = '<table><thead><tr><th>Method</th><th>Endpoint</th><th>Description</th></tr></thead><tbody>' + rows + '</tbody></table>';
    });
  </script>
</body>
</html>`;

module.exports = { buildOpenApiSpec, swaggerHtml };
