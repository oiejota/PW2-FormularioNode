const express = require('express');
const app = express();
const path = require('path');
const port = 3000;
app.use(express.static('public'));
app.use(express.json());
app.get('/', (req, res) => {
res.sendFile(path.join(__dirname, 'public', 'contactform.html'));
});
app.post('/send-email', (req, res) => {
console.log(req.body);
res.send('Dados recebidos');
});
app.listen(port, () => {
console.log(`Servidor funconando na porta ${port}`);
})