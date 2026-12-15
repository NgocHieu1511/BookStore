const express = require("express");
const http = require("http");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const connectDB = require("./config/connectDB");
const { initSocket } = require("./config/socket");
const routes = require("./routes/index.routes");
const { setupMeili } = require("./config/meiliSearch");
const { startCartCron } = require("./services/cronJobsCart.service");

const app = express();
app.set("trust proxy", 1); // Render nằm sau proxy
const port = process.env.PORT || 3000; // Render cấp cổng qua biến PORT

const CLIENT_ORIGINS = [
  process.env.CLIENT_URL, // vd: https://ten-app.vercel.app (không có dấu / cuối)
  "http://localhost:5173",
  "http://127.0.0.1:5173",
].filter(Boolean);

app.use(cookieParser());
app.use(cors({ origin: CLIENT_ORIGINS, credentials: true }));

connectDB()
  .then(() => {
    startCartCron();
    return setupMeili();
  })
  .catch((e) => console.error("[Meili] setup lỗi:", e.message));

app.get("/", (req, res) => {
  return res.json({
    message: "ok",
    metadata: { message: "Ok" },
  });
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
routes(app);

app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    message: err.message || "Lỗi server",
  });
});

const server = http.createServer(app);
initSocket(server, CLIENT_ORIGINS);

server.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});