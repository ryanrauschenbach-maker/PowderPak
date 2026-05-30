/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    // Pretty URLs → underlying static HTML in /public
    return [
      { source: '/command-center', destination: '/dashboards/command_center.html' },
      { source: '/orders',         destination: '/dashboards/order_intelligence.html' },
      { source: '/checklist',      destination: '/dashboards/order_checklist.html' },
      { source: '/shipments',      destination: '/dashboards/shipment_map.html' },
      { source: '/customers',      destination: '/dashboards/customer_detail.html' },
      { source: '/suppliers',      destination: '/dashboards/supplier_detail.html' },
      { source: '/cashflow',       destination: '/dashboards/cash_flow.html' },
      { source: '/ieepa',          destination: '/dashboards/ieepa_tracker.html' },
    ];
  },
};
module.exports = nextConfig;
