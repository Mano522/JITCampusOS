require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const portalRoutes = require('./src/routes/portalRoutes');
const { checkMysqlReady, getDatabaseStatusMessage } = require('./src/db/mysqlClient');

const app = express();
const PORT = process.env.PORT || 3500;

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(express.static(path.join(__dirname, 'public')));
app.use('/api', portalRoutes);

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, async () => {
  await checkMysqlReady();
  console.log(`Jyothy Institute of Technology Portal running at http://localhost:${PORT}`);
  console.log(`Database status: ${getDatabaseStatusMessage()}`);
});
