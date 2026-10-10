export class RegraNegocioError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    /** Dados extras devolvidos ao cliente (ex.: para decidir se oferece "forçar"). */
    public readonly detalhes?: Record<string, unknown>,
  ) {
    super(message);
  }
}
