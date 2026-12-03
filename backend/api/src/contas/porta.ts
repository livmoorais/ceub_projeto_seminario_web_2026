/**
 * ContasPort (app/core no UML do UC02): a regra "só quem tem chave Pix cadastrada publica anúncio"
 * pertence ao Módulo 01 (Req. 002), que a expõe para o Módulo 02.
 */
export interface ContasPort {
  possuiChavePix(usuarioId: string): boolean;
}

/**
 * PROVISÓRIO: o cadastro da chave Pix (Req. 002) ainda não foi implementado, então ninguém tem chave.
 * Enquanto isso, esta implementação libera a publicação para qualquer conta. Quando o Req. 002 existir,
 * troque por uma que consulte a chave Pix de verdade; o módulo de anúncios já chama a porta.
 */
export const contasSemChavePixAinda: ContasPort = { possuiChavePix: () => true };
