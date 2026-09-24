//Servidor Basico backend
//Reunião 3 - Configuração do ambiente Node.js
//Autor: Sabrina Prates dos Santos | Letícia Leme Medeiros

import express from "express";

const app = express();

app.listen(3000, () =>{
    console.log("Servidor ativo na porta 3000");
});

app.get("/", (req,res) =>{
    res.send("Servidor do PI-II-TIME12 funcionando!");
});