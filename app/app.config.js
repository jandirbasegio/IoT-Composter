// Complementa o app.json. No EAS Build o google-services.json (que não vai para o git)
// chega por uma variável de ambiente do tipo "file"; localmente usa o arquivo da pasta app/.
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
  },
});
