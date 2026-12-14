// Normal builds use app.json as is. FOODLENS_PAGES=1 builds a static web app
// for GitHub Pages (served from /Foodlens-), so the app can run in a phone browser.
module.exports = ({ config }) => {
  if (!process.env.FOODLENS_PAGES) return config;
  return {
    ...config,
    web: { ...config.web, output: 'single' },
    experiments: { ...config.experiments, baseUrl: '/Foodlens-' },
  };
};
