const https = require('https');

https.get('https://generativelanguage.googleapis.com/v1beta/models?key=AIzaSyAmXEuVGwSlm4L8mje_Md_sgWKibwHSBsI', (res) => {
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  res.on('end', () => {
    try {
      const models = JSON.parse(data).models;
      console.log("Available models:", models.map(m => m.name));
    } catch (e) {
      console.error("Parse error:", data);
    }
  });
});
