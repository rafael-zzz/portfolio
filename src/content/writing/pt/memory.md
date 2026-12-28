---
locale: pt
sourceSlug: memory
sourceHash: b4c40407b51e219a73174fd84ec3fda5a99b2a7e258dfd8d2d3912201d82315e
title: Memória
description: Meus estudos sobre memória
publishedAt: 2026-12-17
draft: false
featured: true
tags: [memory, low-level, security]
---

#### Introdução

Para começar, esse texto é um agradecimento ao meu professor de segurança. Baixo nível é um assunto que desperta meu interesse desde o começo da graduação, mas é também o tipo de coisa que só faz sentido depois que alguém te senta e mostra a pilha crescendo pra baixo enquanto o buffer enche pra cima. Isso aqui é o que ficou de mim estudando como a memória de um programa é organizada e como um atacante pode virar esse jogo contra o próprio programa.

---

#### Conceitos Chave

**Corrupção de Memória**: classe de falhas em que uma leitura ou escrita quebra uma premissa de segurança da memória que o programa dependia, mudando um dado que a lógica do programa usa para decidir algo.

**Primitiva**: o poder concreto que uma corrupção de memória dá ao atacante, como controlar o EIP, escrever um valor num endereço escolhido ou ler um endereço arbitrário.

**Stack Frame**: o espaço da pilha reservado para uma chamada de função enquanto ela está em execução, criado pelo prólogo e desfeito pelo epílogo.

**EIP**: o registrador que guarda o endereço da próxima instrução a ser executada pela CPU.

**ESP**: o registrador que aponta para o topo da pilha.

**EBP**: o registrador que aponta para a base do stack frame da função em execução.

**Wraparound**: em inteiros unsigned, a redução do resultado módulo 2 elevado a n. Comportamento bem definido pela norma do C, não é overflow.

**Overflow/Underflow (signed)**: em inteiros com sinal, ultrapassar o máximo ou o mínimo representável. Comportamento indefinido pela norma do C.

**Format String**: falha em que o dado do usuário vira o próprio argumento de formato de uma função como `printf`, em vez de ser só um argumento dela.

**Heap Overflow**: escrita além de um bloco alocado dinamicamente, que atinge dados vizinhos ou os metadados do alocador.

**Use-After-Free**: uso de um ponteiro depois que a memória para a qual ele aponta já foi liberada, podendo acessar dados de outra alocação feita no mesmo endereço.

**Canário**: valor aleatório colocado pelo compilador entre as variáveis locais e o endereço de retorno, conferido no epílogo antes do `RET`.

## O Início

Até então, toda falha que eu tinha estudado vivia na camada de aplicação: XSS, SQL injection, uma sessão mal validada. Aqui o terreno muda de figura, a falha passa a viver dentro da memória do processo, em programas compilados, e o raciocínio de causa raiz continua o mesmo: alguém confiou em algo que não deveria. A diferença é que agora esse "algo" é um registrador, um endereço ou um bloco de heap.

## 1. A Pilha e a Chamada de Função

### 1.1 Registradores que importam

- 1.1.1: Pra acompanhar o que acontece numa chamada de função, bastam três registradores. Uso aqui a nomenclatura de x86 de 32 bits (EIP, ESP, EBP), que foi a arquitetura dos desafios que resolvi e da minha avaliação da disciplina; em x86-64 os mesmos papéis são RIP, RSP e RBP, com ponteiros de 8 bytes em vez de 4. A lógica de prólogo e epílogo é idêntica nas duas, então não vou misturar os dois conjuntos de nomes no mesmo exemplo.
- 1.1.2: **EIP** aponta pra próxima instrução. Registrador é parte da CPU, nunca fica na RAM nem na pilha, dizer o contrário é bordão clássico de pegadinha de prova.
- 1.1.3: **ESP** aponta pro topo da pilha, que cresce "decrescendo": cada `PUSH` diminui o ESP. **EBP** aponta pra base do frame atual, e existe porque sem uma referência de base fixa não dá pra saber onde o frame de uma função termina, principalmente quando uma função chama outra que chama outra.

### 1.2 Prólogo e Epílogo

- 1.2.1: O **prólogo** é a primeira coisa que a função chamada executa, depois do `CALL`. Ele salva o EBP do chamador, aponta o EBP pra base do novo frame e reserva espaço pras variáveis locais.
- 1.2.2: O **epílogo** é o inverso: desfaz o frame, restaura o EBP do chamador e termina com `RET`, que lê o endereço de retorno do topo da pilha e o coloca em EIP.

```asm
; x86, 32 bits
push ebp          ; salva a base do chamador
mov  ebp, esp     ; EBP aponta pra base do novo frame
sub  esp, 0x18    ; reserva espaço pras variáveis locais
; ... corpo da função ...
leave             ; equivale a: mov esp, ebp  /  pop ebp
ret               ; tira o topo da pilha e coloca em EIP
```

- 1.2.3: Pergunta que costuma confundir: por que salvar o EBP em vez de só devolver o ESP no fim? Porque não há garantia de onde o ESP termina depois de tudo que a função fez com a pilha; o EBP funciona como uma referência fixa que o epílogo sabe restaurar sem depender do histórico da execução.

### 1.3 O Stack Frame

- 1.3.1: Juntando tudo, o frame fica assim, do endereço mais alto pro mais baixo:

```text
| argumentos          |
| endereço de retorno |  <- empilhado pelo CALL
| EBP salvo           |  <- EBP aponta aqui
| variáveis locais    |  <- a escrita cresce pra cima a partir daqui
```

- 1.3.2: Essa é a imagem que sustenta tudo o que vem a seguir. Se uma variável local for um buffer e a escrita nele passar do tamanho reservado, ela sobe primeiro sobre o EBP salvo e depois sobre o endereço de retorno.

## 2. Stack Overflow

### 2.1 O bug

- 2.1.1: Um *stack-based buffer overflow* ocorre quando um dado copiado pra um buffer na pilha excede o espaço reservado pra ele. O exemplo clássico, em x86 de 32 bits:

```c
#include <stdio.h>
#include <string.h>

void greet(const char *name) {
    char buffer[16];
    strcpy(buffer, name); // sem checagem de tamanho
    printf("Hello, %s\n", buffer);
}

int main(int argc, char **argv) {
    if (argc > 1) greet(argv[1]);
    return 0;
}
```

- 2.1.2: `strcpy` copia até achar um byte nulo, sem nunca olhar o tamanho de `buffer`. Um argumento longo o suficiente sobrescreve o EBP salvo e, logo depois, o endereço de retorno. Com bytes aleatórios o programa costuma morrer de *segmentation fault*; com um endereço escolhido a dedo, o programa perde o controle do próprio fluxo, que passa para o atacante.
- 2.1.3: Esse não é o mesmo bug que esgotar a pilha com recursão infinita. Um é escrita fora do limite de um buffer; o outro é consumir todo o espaço da pilha porque nenhuma chamada retornou. As duas coisas têm "stack" e "overflow" no nome, só isso.

### 2.2 Shellcode e NOP sled

- 2.2.1: Redirecionar o fluxo é só a prova de conceito. O que o atacante geralmente quer é uma shell, e uma das formas tradicionais é o *shellcode*: um fragmento de assembly, convertido em opcodes, injetado no próprio buffer que está sendo estourado.
- 2.2.2: O problema prático é acertar o endereço exato de início do shellcode, já que a posição da pilha varia entre execuções. A solução é o **NOP sled**: uma sequência longa de instruções que não fazem nada antes do shellcode. Se o endereço de retorno cair em qualquer ponto dentro do sled, a execução "escorrega" instrução por instrução até alcançar o shellcode de qualquer jeito.

### 2.3 ret2libc e ROP

- 2.3.1: Quando a pilha é marcada como não executável (ver NX/DEP abaixo), o shellcode na pilha não roda. A alternativa é reaproveitar código que já existe no processo: no **ret2libc**, o atacante retorna pra uma função da libc, como `system()`, passando o comando desejado como argumento.
- 2.3.2: O **Return-Oriented Programming (ROP)** generaliza essa ideia: em vez de retornar só pra uma função inteira, encadeia pequenos trechos de instruções já existentes, os *gadgets*, montando uma computação arbitrária sem nunca injetar uma instrução nova.

### 2.4 Defesas

- **NX/DEP**: marca a pilha (e outras páginas de dados) como não executável. Não impede desviar o EIP, só impede executar código a partir dali, por isso ele empurra o atacante pro ret2libc, não resolve o bug.
- **ASLR**: torna aleatória a posição base do programa e das bibliotecas a cada execução. A distância relativa entre as funções dentro de uma biblioteca continua sempre a mesma; vazar um único endereço basta pra calcular o deslocamento e recalcular o resto.
- **Stack Canary**: valor conferido no epílogo antes do `RET`. Um transbordamento linear precisa passar por cima dele antes de alcançar o endereço de retorno, então ele "morre" antes do dano real, como o canário de mina de carvão.
- **PIE**: permite carregar o próprio código do programa numa base aleatória. Sem ele, o executável fica num endereço fixo mesmo com ASLR ativo nas bibliotecas.

Nenhuma dessas proteções, sozinha ou combinada, garante que a falha deixou de ser explorável. Um vazamento de memória pode neutralizar o canário e o ASLR ao mesmo tempo.

```
Detalhe engraçado: um caso real de integer overflow em código embarcado foi um sistema de entretenimento de avião em que incrementar repetidamente a "vida" de um personagem num joguinho fez o valor passar de 127 e virar negativo, derrubando a iluminação da cabine e o próprio entretenimento. O estrago ficou contido porque os sistemas de controle de voo ficam em redes fisicamente separadas das de iluminação e entretenimento, que dividem a mesma rede entre si.
```

## 3. Integer Overflow: Wraparound x Overflow

- 3.1.1: Os inteiros do C têm tamanho finito, e o que acontece no limite depende do tipo ser `unsigned` ou `signed`. Essa é a distinção que a maioria das pessoas mistura e que vale a pena guardar separada:
  - **Unsigned → wraparound.** O resultado que não cabe no tipo é reduzido módulo 2 elevado a n. Isso está na própria norma do C: todo compilador é obrigado a implementar esse comportamento. Bem definido não quer dizer inofensivo.
  - **Signed → overflow (ou underflow).** Ultrapassar o máximo ou o mínimo representável é comportamento indefinido. A norma não garante nada, e um compilador pode assumir que isso nunca acontece e otimizar de formas surpreendentes.
- 3.1.2: Antes das operações, `char` e `short` são promovidos pra `int`. Ao misturar `signed` e `unsigned` de mesmo rank numa expressão, o valor com sinal é convertido pra `unsigned`, e `-1` vira um número enorme.

Exemplo de wraparound, em C genérico (o tamanho de `unsigned int` costuma ser 32 bits tanto em x86 de 32 quanto de 64 bits, então não depende da arquitetura aqui):

```c
void copia(const char *dados, unsigned int tam) {
    unsigned int total = tam + 1;   // tam == UINT_MAX faz total virar 0
    char *buf = malloc(total);      // bloco minúsculo, ou até NULL
    memcpy(buf, dados, tam);        // cópia enorme: heap overflow
}
```

- 3.1.3: O erro mais comum não é fazer a conta errada, é checar depois da conta já ter estourado. Um teste como `if (size + i > UINT_MAX)` nunca dispara, porque a soma de unsigned já foi reduzida módulo antes da comparação acontecer: ela nunca passa do valor máximo do tipo. A checagem que funciona vem antes da operação, sem depender do resultado dela: `if (i > UINT_MAX - size)`.
- 3.1.4: Overflow de signed não dá pra "usar" contando com wraparound, porque é comportamento indefinido: o compilador pode remover a checagem inteira se concluir que, pela norma, o overflow nunca deveria ocorrer. Isso é o oposto do que acontece com unsigned, onde o wraparound é garantido.

## 4. Format String

- 4.1.1: Acontece quando o dado do usuário vira o argumento de formato de uma função variádica como `printf`, em vez de ser passado como argumento normal. Como ela é variádica, é a própria format string quem diz quantos argumentos ler da pilha, não um parâmetro de contagem.

```c
printf(argv[1]);        // o usuário escolhe o formato: "a casa caiu"
printf("%s", argv[1]);  // o usuário só fornece o dado: seguro
```

- 4.1.2: Os especificadores que importam:
  - `%x` lê um valor da pilha e exibe em hexadecimal, sem seguir ponteiro. É a leitura "segura" do ponto de vista do atacante: vaza dado sem derrubar o programa, e pode vazar o canário ou um endereço que ajuda a calcular o deslocamento do ASLR.
  - `%s` trata o valor lido como ponteiro e segue ele. Se não houver nada ali, o programa quebra.
  - `%n` **escreve** na memória o número de caracteres impressos até aquele ponto, no endereço dado como argumento. É o único especificador que não imprime nada, ele grava.
- 4.1.3: Com uma entrada como `AAAA %x %x %x %x`, a saída mostra valores da pilha e, em algum ponto, aparece `41414141`: a própria entrada, provando que ela está ali, ao lado de ponteiros de frame e endereços de retorno. No `%n`, o atacante controla o valor gravado ajustando a largura da saída com modificadores como `%100x`, antes do `%n`.
- 4.1.4: A correção é sempre a mesma: uma string de formato literal, nunca dado do usuário: `printf("%s", entrada)`.

## 5. Heap Overflow e Use-After-Free

### 5.1 Heap overflow

- 5.1.1: É a escrita além de um bloco alocado dinamicamente (`malloc`/`new`), que atinge dados vizinhos ou os metadados do próprio alocador. Diferente da pilha, não há um alvo fixo como o endereço de retorno: depende de como aquele programa específico organiza suas estruturas na memória.
- 5.1.2: O exemplo clássico são dois registros alocados em sequência, cada um com um ponteiro pro próprio nome, alocado à parte:

```c
struct usuario { int id; char *nome; };

strcpy(u1->nome, argv[1]); // passa do bloco de u1 e sobrescreve u2->nome
strcpy(u2->nome, argv[2]); // escreve no endereço que o atacante escolher
```

- 5.1.3: O atacante controla tanto o destino quanto o valor da segunda escrita: uma escrita arbitrária. Na glibc, cada bloco (*chunk*) ainda tem um cabeçalho com o tamanho, no qual o alocador confia pra liberar e unir blocos vizinhos; corromper esse cabeçalho pode subverter o próprio comportamento de `malloc`/`free`.

### 5.2 Use-After-Free

- 5.2.1: `free()` não apaga o conteúdo da memória, só marca o bloco como reutilizável. Se o programa continuar usando um ponteiro depois do `free`, e uma alocação seguinte reaproveitar o mesmo endereço, o ponteiro antigo passa a ler ou escrever dado que pertence a outra estrutura.

```c
free(obj);
char *novo = malloc(sizeof(*obj));  // pode reaproveitar o mesmo bloco
memcpy(novo, entrada, sizeof(*obj)); // o atacante preenche o bloco
obj->acao();                         // ponteiro antigo chama o que o atacante quiser
```

- 5.2.2: Se o objeto liberado guarda um ponteiro de função (ou, em C++, uma vtable), e o atacante consegue controlar os bytes que reocupam aquele endereço, ele escolhe qual função é chamada. A correção direta é atribuir `NULL` ao ponteiro logo depois do `free`: um uso indevido depois disso vira um erro imediato e barulhento, em vez de um acesso silencioso a memória reaproveitada.
- 5.2.3: Um detalhe que separa isso de um crash comum: a corrupção pode não quebrar nada na hora. O programa continua rodando normalmente até, em algum momento mais tarde, efetivamente seguir o ponteiro corrompido.

### 5.3 GOT, PLT e por que reescrever um ponteiro importa

- 5.3.1: Com ligação dinâmica, o endereço real de uma função de biblioteca só é conhecido em tempo de execução. A **GOT** (Global Offset Table) guarda esses endereços, e a **PLT** (Procedure Linkage Table) é quem consulta a GOT antes de saltar pra função de verdade. Um heap overflow, ou um `%n` de uma format string, que alcance uma entrada da GOT desvia qualquer chamada futura àquela função pra onde o atacante quiser. O **RELRO** (Relocation Read-Only) existe justamente pra marcar a GOT como somente leitura depois que todas as referências já foram resolvidas, fechando essa porta.

## Minha Prática

A leitura só leva até certo ponto, os desafios do Microcorruption ajudaram bastante a fixar isso. Resolvi exercícios de várias categorias: um buffer overflow que redireciona a execução (Cusco), injeção de shellcode (Reykjavik e Whitehorse), um buffer overflow simples de controle de fluxo (Hanoi), bypass de verificação de senha (New Orleans e Sydney), format string (Addis Ababa e Novosibirsk) e integer overflow (Jakarta). Pra cada um anotei a entrada que funcionou e o que ela mostrava sobre o programa.

A avaliação da disciplina foi um stack overflow em x86 de 32 bits de verdade: um programa com uma função escondida que imprime a flag quando seu primeiro argumento é igual a uma constante específica. O buffer ficava 72 bytes abaixo do EBP salvo, então 76 bytes de preenchimento alcançavam o endereço de retorno. Montei o payload em Python: 76 bytes de preenchimento, o endereço da função escondida no lugar do endereço de retorno, um endereço de retorno falso pra ela devolver o fluxo sem quebrar o programa, e por fim o valor esperado como primeiro argumento.

```python
import sys, struct

p32 = lambda x: struct.pack("<I", x)  # little endian
offset = 76        # buffer até o EBP salvo, até o EIP alvo
addr = 0x0804855D   # endereço da função print_flag
codigo = 0xDEADBEEF # valor comparado dentro de print_flag

sys.stdout.buffer.write(b"A" * offset + p32(addr) + p32(0) + p32(codigo))
```

Rodar isso contra o binário devolveu a flag. Foi a primeira vez que o diagrama da pilha que eu desenhava nas anotações virou alguma coisa que eu conseguia realmente mover.

## Conclusão

O que eu gosto no baixo nível é que nada é mágica. Se o programa fez algo inesperado, o motivo está na memória, e você pode ir até lá e olhar. Escrever código mais seguro começa por saber o que acontece por baixo dele, seja verificando limites, usando funções mais seguras ou escolhendo uma linguagem com segurança de memória, como Rust.

> "Se eu vi mais longe, foi por estar sobre ombros de gigantes."
>
> — Isaac Newton

---

## Recursos e Referências:

- [Microcorruption](https://microcorruption.com/)
- _The Shellcoder's Handbook_, 2ª edição, de Anley, Heasman, Lindner e Richarte
- _Smashing the Stack for Fun and Profit_, de Aleph One
- System V AMD64 ABI (especificação de registradores e alinhamento de pilha em x86-64)
