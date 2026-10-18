//Servidor Basico backend
//Reunião 3 - Configuração do ambiente Node.js
//Autor: Sabrina Prates dos Santos | Letícia Leme Medeiros

import express from "express";
// Rotas de Detalhes da Demanda e comentarios (Aluno 5 - Nicolas Marques Linares)
import rotasDetalhesDemanda from "./rotas/detalhes_demanda.ts";

const app = express();

// GET /demandas/:id, GET /demandas/:id/comentarios e POST /demandas/:id/comentarios
app.use("/demandas", rotasDetalhesDemanda);

app.listen(3000, () =>{
    console.log("Servidor ativo na porta 3000");
});

app.get("/", (req,res) =>{
    res.send("Servidor do PI-II-TIME12 funcionando!");
});