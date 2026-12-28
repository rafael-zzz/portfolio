---
locale: en
title: Memory
description: My studies on memory
publishedAt: 2026-12-17
draft: false
featured: true
tags: [memory, low-level, security]
---

#### Introduction

To begin with, this text is a thank-you to my security teacher. Low-level is a subject that has sparked my interest since the start of my degree, but it is also the kind of thing that only makes sense after someone sits you down and shows you the stack growing downwards while the buffer fills upwards. This is what stayed with me from studying how a program's memory is organized and how an attacker can turn that game against the program itself.

---

#### Key Concepts

**Memory Corruption**: a class of flaws where a read or write breaks a memory-safety assumption the program depended on, changing data that the program's logic uses to decide something.

**Primitive**: the concrete power that a memory corruption gives the attacker, such as controlling EIP, writing a value to a chosen address or reading an arbitrary address.

**Stack Frame**: the space on the stack reserved for a function call while it is running, created by the prologue and torn down by the epilogue.

**EIP**: the register that holds the address of the next instruction to be executed by the CPU.

**ESP**: the register that points to the top of the stack.

**EBP**: the register that points to the base of the stack frame of the running function.

**Wraparound**: in unsigned integers, the reduction of the result modulo 2 to the power of n. It is behavior well defined by the C standard, not overflow.

**Overflow/Underflow (signed)**: in signed integers, going past the largest or smallest representable value. It is undefined behavior under the C standard.

**Format String**: a flaw where user data becomes the format argument itself of a function such as `printf`, instead of being just one of its arguments.

**Heap Overflow**: a write past the end of a dynamically allocated block, which hits neighbouring data or the allocator's metadata.

**Use-After-Free**: the use of a pointer after the memory it points to has been freed, possibly accessing data from another allocation made at the same address.

**Canary**: a random value placed by the compiler between the local variables and the return address, checked in the epilogue before `RET`.

## The Beginning

Until then, every flaw I had studied lived in the application layer: XSS, SQL injection, a poorly validated session. Here the terrain changes: the flaw now lives inside the process's memory, in compiled programs, and the root-cause reasoning stays the same: someone trusted something they shouldn't have. The difference is that this "something" is now a register, an address or a heap block.

## 1. The Stack and the Function Call

### 1.1 Registers that matter

- 1.1.1: To follow what happens in a function call, three registers are enough. I use 32-bit x86 naming here (EIP, ESP, EBP), since that was the architecture of the challenges I solved and of my course evaluation; on x86-64 the same roles belong to RIP, RSP and RBP, with 8-byte pointers instead of 4. The prologue and epilogue logic is identical in both, so I won't mix the two sets of names in the same example.
- 1.1.2: **EIP** points to the next instruction. A register is part of the CPU, it never lives in RAM or on the stack; claiming otherwise is a classic trick line in exams.
- 1.1.3: **ESP** points to the top of the stack, which grows by "decreasing": each `PUSH` lowers ESP. **EBP** points to the base of the current frame, and it exists because without a fixed base reference there is no way to know where a function's frame ends, especially when one function calls another that calls another.

### 1.2 Prologue and Epilogue

- 1.2.1: The **prologue** is the first thing the called function executes, after the `CALL`. It saves the caller's EBP, points EBP at the base of the new frame and reserves space for the local variables.
- 1.2.2: The **epilogue** is the reverse: it tears down the frame, restores the caller's EBP and ends with `RET`, which reads the return address from the top of the stack and puts it into EIP.

```asm
; x86, 32-bit
push ebp          ; saves the caller's base
mov  ebp, esp     ; EBP points to the base of the new frame
sub  esp, 0x18    ; reserves space for the local variables
; ... function body ...
leave             ; equivalent to: mov esp, ebp  /  pop ebp
ret               ; takes the top of the stack and puts it into EIP
```

- 1.2.3: A question that often causes confusion: why save EBP instead of just restoring ESP at the end? Because there is no guarantee where ESP ends up after everything the function did with the stack; EBP works as a fixed reference that the epilogue knows how to restore without depending on the execution history.

### 1.3 The Stack Frame

- 1.3.1: Putting it all together, the frame looks like this, from the highest address to the lowest:

```text
| arguments        |
| return address   |  <- pushed by CALL
| saved EBP        |  <- EBP points here
| local variables  |  <- writes grow upwards from here
```

- 1.3.2: This is the picture that holds up everything that follows. If a local variable is a buffer and the write into it goes past the reserved size, it climbs first over the saved EBP and then over the return address.

## 2. Stack Overflow

### 2.1 The bug

- 2.1.1: A *stack-based buffer overflow* happens when data copied into a buffer on the stack exceeds the space reserved for it. The classic example, on 32-bit x86:

```c
#include <stdio.h>
#include <string.h>

void greet(const char *name) {
    char buffer[16];
    strcpy(buffer, name); // no size check
    printf("Hello, %s\n", buffer);
}

int main(int argc, char **argv) {
    if (argc > 1) greet(argv[1]);
    return 0;
}
```

- 2.1.2: `strcpy` copies until it finds a null byte, without ever looking at the size of `buffer`. A long enough argument overwrites the saved EBP and, right after it, the return address. With random bytes the program usually dies of a *segmentation fault*; with a hand-picked address, what dies is the program's control over its own flow, which passes to the attacker.
- 2.1.3: This is not the same bug as exhausting the stack with infinite recursion. One is a write outside the bounds of a buffer; the other is using up all the stack space because no call ever returned. Both have "stack" and "overflow" in the name, and that is all.

### 2.2 Shellcode and NOP sled

- 2.2.1: Redirecting the flow is only the proof of concept. What the attacker usually wants is a shell, and one of the traditional ways is *shellcode*: a fragment of assembly, converted into opcodes, injected into the very buffer being overflowed.
- 2.2.2: The practical problem is hitting the exact start address of the shellcode, since the position of the stack varies between runs. The solution is the **NOP sled**: a long sequence of instructions that do nothing, placed before the shellcode. If the return address lands anywhere inside the sled, execution "slides" instruction by instruction until it reaches the shellcode anyway.

### 2.3 ret2libc and ROP

- 2.3.1: When the stack is marked as non-executable (see NX/DEP below), shellcode on the stack does not run. The alternative is to reuse code that already exists in the process: in **ret2libc**, the attacker returns into a libc function, such as `system()`, passing the desired command as its argument.
- 2.3.2: **Return-Oriented Programming (ROP)** generalizes this idea: instead of returning only into a whole function, it chains together small stretches of already existing instructions, the *gadgets*, building arbitrary computation without ever injecting a new instruction.

### 2.4 Defenses

- **NX/DEP**: marks the stack (and other data pages) as non-executable. It does not prevent hijacking EIP, it only prevents executing code from there, so it pushes the attacker towards ret2libc; it does not fix the bug.
- **ASLR**: randomizes the base position of the program and the libraries on each run. The relative distance between functions inside a library always stays the same; leaking a single address is enough to work out the offset and recalculate the rest.
- **Stack Canary**: a value checked in the epilogue before `RET`. A linear overflow has to run over it before reaching the return address, so it "dies" before the real damage, like the canary in a coal mine.
- **PIE**: allows the program's own code to be loaded at a random base. Without it, the executable sits at a fixed address even with ASLR active on the libraries.

None of these protections, alone or combined, guarantees that the flaw is no longer exploitable. A memory leak can neutralize the canary and ASLR at the same time.

```
Fun fact: a real case of integer overflow in embedded code was an airplane entertainment system in which repeatedly increasing a character's "life" in a little game made the value go past 127 and turn negative, taking down the cabin lighting and the entertainment itself. The damage stayed contained because the flight control systems are on networks physically separate from those for lighting and entertainment, which share the same network with each other.
```

## 3. Integer Overflow: Wraparound vs. Overflow

- 3.1.1: C integers have a finite size, and what happens at the limit depends on whether the type is `unsigned` or `signed`. This is the distinction most people mix up and that is worth keeping separate:
  - **Unsigned → wraparound.** A result that does not fit in the type is reduced modulo 2 to the power of n. This is in the C standard itself: every compiler is required to implement this behavior. Well defined does not mean harmless.
  - **Signed → overflow (or underflow).** Going past the largest or smallest representable value is undefined behavior. The standard guarantees nothing, and a compiler may assume it never happens and optimize in surprising ways.
- 3.1.2: Before operations, `char` and `short` are promoted to `int`. When mixing `signed` and `unsigned` of the same rank in an expression, the signed value is converted to `unsigned`, and `-1` becomes a huge number.

An example of wraparound, in generic C (the size of `unsigned int` is usually 32 bits on both 32-bit and 64-bit x86, so it does not depend on the architecture here):

```c
void copy(const char *data, unsigned int len) {
    unsigned int total = len + 1;   // len == UINT_MAX makes total become 0
    char *buf = malloc(total);      // tiny block, or even NULL
    memcpy(buf, data, len);         // huge copy: heap overflow
}
```

- 3.1.3: The most common mistake is not getting the arithmetic wrong, it is checking after the arithmetic has already overflowed. A test such as `if (size + i > UINT_MAX)` never fires, because the unsigned sum has already been reduced modulo before the comparison happens: it never exceeds the maximum value of the type. The check that works comes before the operation, without depending on its result: `if (i > UINT_MAX - size)`.
- 3.1.4: Signed overflow cannot be "used" by counting on wraparound, because it is undefined behavior: the compiler may remove the whole check if it concludes that, according to the standard, the overflow should never occur. This is the opposite of what happens with unsigned, where wraparound is guaranteed.

## 4. Format String

- 4.1.1: It happens when user data becomes the format argument of a variadic function such as `printf`, instead of being passed as a normal argument. Since the function is variadic, it is the format string itself that says how many arguments to read from the stack, not a count parameter.

```c
printf(argv[1]);        // the user picks the format: game over
printf("%s", argv[1]);  // the user only supplies the data: safe
```

- 4.1.2: The specifiers that matter:
  - `%x` reads a value from the stack and displays it in hexadecimal, without following a pointer. It is the "safe" read from the attacker's point of view: it leaks data without crashing the program, and it can leak the canary or an address that helps work out the ASLR offset.
  - `%s` treats the value read as a pointer and follows it. If there is nothing there, the program crashes.
  - `%n` **writes** to memory the number of characters printed up to that point, at the address given as an argument. It is the only specifier that prints nothing, it stores.
- 4.1.3: With an input such as `AAAA %x %x %x %x`, the output shows values from the stack and, at some point, `41414141` appears: the input itself, proving that it is there, next to frame pointers and return addresses. With `%n`, the attacker controls the value written by adjusting the output width with modifiers such as `%100x`, before the `%n`.
- 4.1.4: The fix is always the same: a literal format string, never user data: `printf("%s", input)`.

## 5. Heap Overflow and Use-After-Free

### 5.1 Heap overflow

- 5.1.1: It is a write past the end of a dynamically allocated block (`malloc`/`new`), which hits neighbouring data or the allocator's own metadata. Unlike the stack, there is no fixed target such as the return address: it depends on how that particular program lays out its structures in memory.
- 5.1.2: The classic example is two records allocated in sequence, each with a pointer to its own name, allocated separately:

```c
struct user { int id; char *name; };

strcpy(u1->name, argv[1]); // runs past u1's block and overwrites u2->name
strcpy(u2->name, argv[2]); // writes to whatever address the attacker chooses
```

- 5.1.3: The attacker controls both the destination and the value of the second write: an arbitrary write. In glibc, each block (*chunk*) also has a header with its size, which the allocator trusts when freeing and merging neighbouring blocks; corrupting this header can subvert the behavior of `malloc`/`free` itself.

### 5.2 Use-After-Free

- 5.2.1: `free()` does not erase the contents of memory, it only marks the block as reusable. If the program keeps using a pointer after the `free`, and a later allocation reuses the same address, the old pointer ends up reading or writing data that belongs to another structure.

```c
free(obj);
char *fresh = malloc(sizeof(*obj));  // may reuse the same block
memcpy(fresh, input, sizeof(*obj));  // the attacker fills the block
obj->action();                       // the old pointer calls whatever the attacker wants
```

- 5.2.2: If the freed object holds a function pointer (or, in C++, a vtable), and the attacker manages to control the bytes that reoccupy that address, they choose which function gets called. The direct fix is to assign `NULL` to the pointer right after the `free`: any misuse after that becomes an immediate, noisy error, instead of a silent access to reused memory.
- 5.2.3: One detail that separates this from an ordinary crash: the corruption may not break anything right away. The program keeps running normally until, at some later point, it actually follows the corrupted pointer.

### 5.3 GOT, PLT and why rewriting a pointer matters

- 5.3.1: With dynamic linking, the real address of a library function is only known at run time. The **GOT** (Global Offset Table) stores these addresses, and the **PLT** (Procedure Linkage Table) is what consults the GOT before jumping to the actual function. A heap overflow, or a `%n` from a format string, that reaches a GOT entry redirects every future call to that function to wherever the attacker wants. **RELRO** (Relocation Read-Only) exists precisely to mark the GOT as read-only after all references have been resolved, closing that door.

## My Practice

Reading only goes so far, and the Microcorruption challenges helped a lot in making this stick. I solved exercises from several categories: a buffer overflow that redirects execution (Cusco), shellcode injection (Reykjavik and Whitehorse), a simple control-flow buffer overflow (Hanoi), password check bypass (New Orleans and Sydney), format string (Addis Ababa and Novosibirsk) and integer overflow (Jakarta). For each one I wrote down the input that worked and what it showed about the program.

The course evaluation was a real 32-bit x86 stack overflow: a program with a hidden function that prints the flag when its first argument equals a specific constant. The buffer sat 72 bytes below the saved EBP, so 76 bytes of padding reached the return address. I built the payload in Python: 76 bytes of padding, the address of the hidden function in place of the return address, a fake return address for it to hand the flow back without breaking the program, and finally the expected value as the first argument.

```python
import sys, struct

p32 = lambda x: struct.pack("<I", x)  # little endian
offset = 76        # buffer up to the saved EBP, up to the target EIP
addr = 0x0804855D   # address of the print_flag function
code = 0xDEADBEEF   # value compared inside print_flag

sys.stdout.buffer.write(b"A" * offset + p32(addr) + p32(0) + p32(code))
```

Running this against the binary returned the flag. It was the first time the stack diagram I kept drawing in my notes turned into something I could actually move.

## Conclusion

What I like about low-level is that nothing is magic. If the program did something unexpected, the reason is in memory, and you can go there and look. Writing safer code starts with knowing what happens underneath it, whether that means checking bounds, using safer functions or choosing a memory-safe language such as Rust.

> "If I have seen further, it is by standing on the shoulders of giants."
>
> — Isaac Newton

---

## Resources & References:

- [Microcorruption](https://microcorruption.com/)
- _The Shellcoder's Handbook_, 2nd edition, by Anley, Heasman, Lindner and Richarte
- _Smashing the Stack for Fun and Profit_, by Aleph One
- System V AMD64 ABI (specification of registers and stack alignment on x86-64)
