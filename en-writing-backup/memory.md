---
locale: en
title: Memory
description: My studies on memory
publishedAt: 2026-12-17
draft: false
featured: true
tags: [memory, low-level, security]
---

## Starting Point

During the classes I had, I could learn about a topic that has sparked my interest since the start of graduation: low-level. How memory is managed during program execution and how it can deviate from the application's expected flow.

## How is it done?

Programmers achieve it through numerous techniques, and it largely depends on programs written in specific languages, primarily C and C++. It is important to understand basic program layout and how debuggers show program information, so you do not lose sight of where the flow is taking the program.

#### Key Concepts

**Memory Corruption**: a read or write that breaks a memory-safety assumption the program relies on, such as writing past an object's bounds or through a dangling pointer, so data the program's logic depends on changes unexpectedly.

**Stack Frame**: the region of the stack reserved for one active call. The `call` instruction pushes the return address, the prologue pushes the caller's frame pointer and lowers `rsp` to reserve space for locals, and the epilogue undoes both before `ret`.

**Return Address**: the address pushed by `call`, pointing to the instruction after it. `ret` pops it into `rip`, so whatever value sits in that slot when the function returns decides where execution resumes.

**Saved Frame Pointer**: the caller's `rbp` (`ebp` on 32-bit), pushed by the prologue and restored by the epilogue. In frames that use one, it sits between the locals and the return address, so an overflow reaches it before the return address.

**Instruction Pointer**: the `rip` register (`eip` on 32-bit), which holds the address of the next instruction to fetch. Controlling its value means controlling which code runs next.

**Stack Buffer Overflow**: a write past the end of a local array on the stack, usually through an unbounded copy such as `strcpy`, `gets` or `sprintf`. The bytes past the array overwrite the saved frame pointer and the return address stored above it.

**Use-After-Free**: a dereference of a pointer after the memory it refers to has been released with `free`. The allocator may already have handed that chunk to a new object, so the stale pointer reads or writes data of the wrong type or contents.

**Format String**: a bug where attacker-controlled data becomes the format argument of a `printf`-family function. Conversions such as `%x` read values from the stack, and `%n` writes the number of characters printed to an address taken from the stack, which makes it a write primitive.

**Integer Overflow**: an arithmetic result outside the range of its type. Unsigned values wrap modulo 2^n, so a length check on the wrapped value can pass while the allocation or copy that follows uses a size the check never meant to allow.

**Shellcode**: machine code that an attacker injects into the process and then jumps to, usually to spawn a shell through `execve("/bin/sh")`. It has to be position-independent, since its address is rarely known in advance, and it only runs where the injected bytes are executable, which NX normally denies.

## Program Layout

A running process sees its virtual address space split into regions, each with its own permissions and role:

- **Text**: the program's machine code, mapped readable and executable but not writable.
- **Data and BSS**: global and static variables. Initialized ones live in `.data`, zero-initialized ones in `.bss`, which the loader maps zero-filled. Both are readable and writable, not executable.
- **Heap**: memory requested at runtime through `malloc` or `new`, which you must give back with `free` or `delete`. glibc splits it into chunks, each with a size header that the allocator trusts when it frees or merges them.
- **Stack**: one frame per active call, holding locals, saved registers and return addresses.

On x86-64 Linux the stack grows towards lower addresses, while the heap generally grows towards higher ones.

## Reading the Debugger

A debugger such as GDB lets you stop the program and look at all of this while it happens. `break` sets where to stop, `stepi` advances one instruction at a time, `info registers` shows the CPU state and `x` examines memory directly.

The registers I keep an eye on are `rip`, the instruction pointer, `rsp`, which holds the address of the top of the stack, and `rbp`, often used as the base of the current frame.

## Deviating the Flow

The classic example is the stack buffer overflow:

```c
#include <stdio.h>
#include <string.h>

void greet(const char *name) {
    char buffer[16];
    strcpy(buffer, name); // no bounds check
    printf("Hello, %s\n", buffer);
}

int main(int argc, char **argv) {
    if (argc > 1) greet(argv[1]);
    return 0;
}
```

`strcpy` copies until it finds a null byte, regardless of the size of `buffer`. A long enough argument writes past it, over the saved frame pointer and then the return address. When `greet` executes `ret`, `rip` is loaded from that slot: random bytes give an invalid address and a crash, while a chosen address sends execution wherever the attacker wants.

The heap has its own versions of this problem: overflows into neighbouring chunks, `use-after-free` and `double free`, which can corrupt the allocator's free lists so that two later allocations return the same memory.

## Defenses

Modern systems do not make this easy:

- **Stack canaries**: a random value stored between the locals and the saved frame pointer and checked in the epilogue before `ret`. On x86-64 glibc it is read from `fs:0x28`, and a mismatch calls `__stack_chk_fail`, which aborts the program.
- **NX**: the NX bit in the page table entry marks a page as non-executable. The stack and heap are mapped that way, so injected bytes cannot run as code directly.
- **ASLR**: randomizes the base addresses of the stack, heap, `mmap` regions and shared libraries on each execution, so an address learned in one run is not valid in the next.
- **PIE**: a position-independent executable, built so the program's own code and data can be loaded at a random base, which brings its addresses under ASLR. Without it, the executable is loaded at a fixed address.

None of them fixes the bug itself; they only make it harder to exploit. Return-Oriented Programming (ROP) exists to get around NX: it chains gadgets, short instruction sequences already in the program or its libraries that each end in `ret`, so the attacker never has to inject code.

## Organizing What I Learned

Memory bugs are easy to talk about loosely, so I started separating the pieces in my notes. A vulnerability is a memory-safety defect: an assumption the program makes that does not hold, such as a copy staying inside its buffer, a pointer still referring to a live object, or a size computation not wrapping. A primitive is the capability the corrupted state grants, such as control of the instruction pointer, a write of a chosen value to a chosen address, or a read from an arbitrary address. A technique is the procedure that turns a primitive into code execution, such as ROP. A mitigation is a compiler, loader or hardware control that blocks a bug or a primitive, such as canaries, NX or ASLR.

Keeping those apart made my notes reusable. A format string bug and a use-after-free can both yield a write primitive, and the technique that finishes one can often finish the other, so each exploit taught me something beyond the one bug it was about.

## Practice

Reading only goes so far, so I worked through the Microcorruption challenges, a set of small embedded programs written in assembly, where the goal is to get past a check by exploiting the program itself. The exercises covered a buffer overflow that redirects execution, injecting shellcode, a format string, an integer overflow and bypassing a password check. For each one I wrote down the input that worked and what it showed about the program. Writing it down was the part that made the ideas stick.

## The Evaluation

The second evaluation of the course was a 32-bit stack overflow in a program with a hidden function that prints the flag when its first argument equals a specific constant. The buffer starts 72 bytes below the saved frame pointer, so 76 bytes of padding reach the return address. With the arguments passed on the stack, the payload was those 76 bytes, then the hidden function's address in the return address slot, a dummy return address for that function to return to, and finally the expected value as its first argument.

That was the first time the stack diagrams in my notes felt like something I could actually move around.

## Conclusion

What I like about low-level is that nothing is magic. If the program did something unexpected, the reason is in memory, and you can go there and look. Writing safer code starts with knowing what happens underneath it, whether that means checking bounds, using safer functions or choosing a memory-safe language such as Rust.
