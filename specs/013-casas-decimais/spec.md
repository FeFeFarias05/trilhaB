# Spec 013 — Casas decimais na memória de cálculo

Status: aprovada (pedido da Fernanda em 2026-12-21: "arruma os achados").

## Por quê

Na memória de cálculo do E4 (SLA abaixo da meta), o campo "Valor devido exato" aparece como `R$ 9.489,7959183673469388`, com 16 casas decimais, difícil de ler. O valor arredondado em centavos aparece logo abaixo.

## O quê

Nas entradas da memória (`formatMemoInput`), um valor em reais com mais de 4 casas decimais passa a ser mostrado com 4 casas, cortadas por manipulação de texto, sem arredondar e sem `parseFloat` nem `Number`. Valores com até 4 casas continuam como hoje (mínimo de 2). O dado original não muda, e os passos e o resultado (`formatMemoText`) continuam como estão, com o valor completo.

## Casos de uso

| Entrada | Exibição |
|---|---|
| `exactDueAmount` = `9489.7959183673469388` | `R$ 9.489,7959` |
| `exactDueAmount` = `10.5` | `R$ 10,50` |
| `exactDueAmount` = `10.12345` | `R$ 10,1234` |
| `roundedDueAmount` = `9489.80` | `R$ 9.489,80` |
| Valor negativo com muitas casas | mantém o sinal e corta em 4 casas |

## Fora de escopo

Mudar os passos e o resultado, o dado do backend ou outros formatos.
