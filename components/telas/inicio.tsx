"use client";
// A tela inicial depende do perfil (Renato → rota, administrativo → painel,
// contadora → NF).
import { useIr } from "../nav";
import { useEffect } from "react";
import { MENU, usePerfil } from "../moldura";

export function Inicio() {
  const perfil = usePerfil();
  const { trocar } = useIr();
  useEffect(() => {
    trocar(MENU[perfil.papel][0].href, "aba");
  }, [perfil, trocar]);
  return null;
}
