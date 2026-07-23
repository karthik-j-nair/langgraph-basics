import express from "express";
import useGraph from "./service/graph.ai.service.js";

const app = express();

app.get("/", (req, res) => {
    res.status(200).json({ status: "ok" });
})

app.post("/use-graph", async (req, res) => {
    await useGraph("what is photosynthesis? tell me in short");
})

export default app;