const legacySettingsFinal = settings;
settings = function () {
  return (
    legacySettingsFinal().replace(
      "Convenio: solo se dispone de las cuatro cifras A/2 reses citadas en el informe. Para el resto se usa una referencia provisional, no garantía de cumplimiento.",
      "Convenio: se usan los totales de mínimos del Anexo IV de 2026 (BOE-A-2026-15645) para los formatos principales. Los mano a mano usan su fila específica; el grupo de rejoneadores se estima por actividad porque faltan las suertes completas, y los formatos sin fila exacta se extrapolan. El festival genérico usa como referencia el picado (o sin picar para novilleros sin picadores). Los sobresalientes y otras particularidades aún no se integran. No garantiza el cumplimiento normativo en 2027.",
    ) +
    `<section><h3>Referencia documental</h3><p><a href="https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-15645" target="_blank" rel="noopener noreferrer">BOE-A-2026-15645 · Anexo IV, honorarios 2026</a>. Las cuantías de convenio no son cachés personales; incluyen los componentes publicados del total contractual. Las cifras de taquilla, prestigio, demanda y negociación son simuladas.</p></section>`
  );
};
