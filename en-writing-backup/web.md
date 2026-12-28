---
locale: en
title: Web Security, from the Ground Up
description: A thank-you to my web security teacher, and a practical reference for anyone starting from zero, from how browsers work to the vulnerability classes they enable.
publishedAt: 2026-12-22
draft: false
featured: false
tags: [security, web, penetration testing]
---

## For My Teacher

This is a thank-you. Web security is hard to learn from scratch, because it sits on top of browsers, protocols, and parsers that most people never think about. My teacher made it make sense, from the first lesson on how a URL is read to the advanced chains near the end of the course. This guide is my attempt to pass that clarity on, to people who have never touched any of it.

## For Anyone Starting Out

You do not need to know much to begin. You need a mental model of three things:

- A browser loads pages from many sources and tries to keep them apart.
- A server trusts what the browser sends unless it checks.
- Every program that reads input is a parser, and two parsers can disagree about the same input.

Most of what follows is those three ideas applied in different places. Read the mechanisms before the attacks. Each vulnerability is a wrong assumption about how something works, so the attack only makes sense once the mechanism does.

## Three Questions

Almost every web vulnerability comes back to three questions: how does this feature work, what does the application trust that it shouldn't, and what happens when that trust is violated. A payload alone teaches very little. Knowing _why_ it works is what lets you find the next variant when the published one is blocked.

#### Key Concepts

**Origin**: The `(scheme, host, port)` triple that browsers use to decide which documents may touch each other. Path is not part of it, and host is compared as a DNS name, not as an IP.

**Same-Origin Policy**: Not one rule but several, each governing a different subsystem (DOM access, `fetch`, storage, cookies) and written at a different time. Its gaps are where many client-side attacks begin.

**Parser differential**: A mismatch where two components read the same input differently, such as a proxy and a backend disagreeing about where a URL or request ends. Most filter bypasses are an instance of this.

**Cache key**: The part of a request a cache uses to decide two requests are "the same." If the response depends on something outside the key, one user's response can be served to another.

**Ambient authority**: Credentials the browser attaches automatically, such as cookies, without the page having to ask. It is convenient, and it is the reason CSRF exists.

**Chaining**: Combining lower-severity findings so that together they reach real impact. The chain is usually what makes a result matter.

## A Learning Path

The order below is the one I would suggest to a beginner. Each stage builds on the one before it, and each ends with something you should be able to do, so you can tell when to move on. Plan on weeks for the first stages and months for the last. The stages are a sequence, but you will loop back, because the advanced classes keep pointing at the basics.

### Stage 1: How the Web Is Built

**Goal:** Understand what happens between typing a URL and seeing a page.

**Learn:**

- The structure of an HTTP request and response: methods, status codes, headers, and bodies.
- How a URL is split into scheme, host, port, path, and query, and why the parts matter for security.
- How cookies are set, stored, and sent, including the attributes `Secure`, `HttpOnly`, and `SameSite`.
- How the browser builds a page from HTML, applies CSS, and runs JavaScript, and how JavaScript reads and changes the page.

**You can:** Use browser developer tools to inspect a request, edit it, replay it, and explain each header you see. Read a cookie's attributes and say what each one blocks.

**Practise:** The PortSwigger Academy's Web Security Academy has a free introduction to HTTP and to how requests are built. Work through it before any attack material.

### Stage 2: The Browser's Boundaries

**Goal:** Know what the browser is protecting, and how each protection gets relaxed.

**Learn:**

- Origins, and the same-origin policy's separate rules for reading the DOM, making requests, storage, and cookies.
- CORS: preflight requests, credentials, and why allowing `null` or reflecting the `Origin` header is dangerous.
- CSP: what each directive restricts, why `'unsafe-inline'` removes most of its value, and how to read a policy on a live site.
- Framing and navigation: why one page can often frame or navigate another without reading it.

**You can:** Given a response, decide whether a cross-origin page can read it, and explain why. Read a CSP header and list its weaknesses.

**Practise:** Build two small local sites on different ports and try to read one from the other, first with no headers, then with CORS and CSP set in different ways. Watching the browser block and allow requests is the fastest way to learn these rules.

### Stage 3: Injection

**Goal:** Recognise when user input reaches an interpreter, and find out what that interpreter does with it.

**Learn, in this order:**

- **SQL injection:** how a query is built from input, how to detect a broken query, and why parameterized queries fix it. Study the union-based and blind variants.
- **Cross-site scripting:** reflected, stored, and DOM-based. Learn that the encoding depends on context: HTML body, attribute, JavaScript string, and URL each need different handling.
- **Server-side template injection and XML external entities:** how a template engine or XML parser can reach more than the data it was given.
- **Path traversal:** how a file path escapes its directory, and how to normalise and check paths properly.

**You can:** Explain why a sanitizer that works in one context fails in another. Show, on a lab, the difference between a query that returns data and one that just changes behaviour.

**Practise:** The Academy's SQL injection and cross-site scripting topics are the standard place to start, with labs graded from apprentice to expert. Do the apprentice labs first and the expert labs only after you can explain each step.

### Stage 4: Identity and Access

**Goal:** Learn the difference between who a user is and what they are allowed to do.

**Learn:**

- Authentication flows and their weak points: login throttling, password reset, multi-factor steps that can be skipped.
- Session tokens: how they are generated, how long they live, and what happens when they leak.
- Access control and IDOR: checking ownership of each object, and checking permissions on every endpoint, not just the ones the interface shows.
- CSRF: why ambient cookies make it possible, and why `SameSite` is a mitigation rather than a complete fix.
- JWT and OAuth: what each part of a token claims, how the signature is checked, and how redirect URIs can be abused.

**You can:** Take an application with two user accounts and find an object that one can read or change that belongs to the other. Explain why a token is trusted and what would make it untrusted.

**Practise:** The Academy's access control and authentication topics have labs that map closely to real findings. Try them with two accounts so you practise switching identities.

### Stage 5: Server-Side Processing

**Goal:** Learn to spot places where the server does work on input you control.

**Learn:**

- Server-side request forgery: any feature that fetches a URL, and why filters on the address fail when the filter and the HTTP client parse it differently.
- File upload: validating the real type of a file, storing it outside the web root, and handling how processing libraries treat hostile input.
- Deserialization: why reconstructing objects from attacker-controlled bytes is dangerous, and why the danger comes from classes that already exist in the application.

**You can:** Identify, in an application you use, every feature that takes a URL or a file. Explain how the server would fetch or process it.

**Practise:** Academy labs for SSRF and file upload cover the core ideas. Deserialization labs are more specific to a language, so start with one language you already know.

### Stage 6: Infrastructure and Protocols

**Goal:** Understand how a request changes as it passes through proxies, caches, and CDNs, and where the layers disagree.

**Learn:**

- HTTP request smuggling: how front-end and back-end servers can disagree about where a request ends, and why connection reuse makes it worse.
- Web cache poisoning and deception: what a cache keys on, what it ignores, and how a victim ends up with a response meant for someone else.
- Host header attacks and subdomain takeover: how trusting the `Host` header or a dangling DNS record turns a configuration mistake into an exploit.
- WebSockets and GraphQL: how the authorization you apply to HTTP requests can be missing from messages and individual fields.

**You can:** Explain why a single request can behave differently at two hops. Describe the cache key for a page and say what would make it unsafe.

**Practise:** The Academy's request smuggling and web cache topics are the reference labs. They are hard, so treat them as a second pass after you have finished the earlier stages.

### Stage 7: Logic and Cryptography

**Goal:** Learn the flaws that scanners miss, because the code works as written and the problem is in the design.

**Learn:**

- Business logic: discounts, limits, and workflows that assume steps happen in order.
- Race conditions: the gap between a check and the action that follows it, and how sending requests at the same time exploits it.
- Cryptography misuse: fast hashes for passwords, encryption without integrity checks, and tokens generated from predictable data.

**You can:** Map a multi-step workflow and list the assumptions it makes. Explain why a password hash should be slow, and why an encryption mode without authentication can be tampered with.

**Practise:** Academy labs on business logic and race conditions are a good test of whether you can reason about a workflow rather than a payload. For cryptography, work through the concepts in a book or course rather than expecting a lab to teach them.

## Between the Stages

Keep a notes file as you go. Write each class in your own words, with its root cause, how you found it, and how you fixed it. Coming back to those notes later teaches you more than reading the lessons again, and it becomes the reference you wanted when you started.

Use a method each time you test, rather than trying payloads at random. Map what exists, list what the application trusts, test one assumption at a time, and record what you learn. Most of the stages above are different answers to the same three questions.

## How the Web Works

Reading the platform before the attack pays off, because each vulnerability class is a wrong assumption about something in it.

**URLs and encoding.** A URL is parsed differently depending on the standard in use. The WHATWG URL standard that browsers follow and the RFC 3986 grammar used by many servers and libraries do not agree on every input. Relative URLs resolve in surprising ways, and encoding can be applied in several layers. Scheme and host blocklists are structurally hard to make complete for this reason.

**HTTP.** A request's length can be set by `Content-Length` or by `Transfer-Encoding`, and servers and proxies do not always agree on which one wins. Keep-alive reuses one connection for many requests, so a single parsing mismatch can affect the next user's request. Caching is implicit by default unless the response says otherwise, which makes a cache a shared store that other people can read from.

**Document parsing.** HTML has a tokenizer and parsing modes that a regex-based filter cannot reproduce. A `<script>` block is parsed in a special mode, so the rules for what closes it differ from the rules for ordinary markup. JavaScript runs in several contexts, each with its own escaping rules, and a value may need decoding several times before it is safe to use. CSS parsing can resynchronise after an error in ways that leak data. Content sniffing can override the declared `Content-Type`, so the browser may treat a file as HTML even when the server said it was an image.

**Browser boundaries.** The same-origin policy stops one origin from reading another's data. CORS is the sanctioned way to relax it: a server can allow a specific origin to read a response. Note what CORS does not do: it does not stop the request from being sent, and a server that reflects any `Origin` back with credentials allowed has effectively turned the policy off. CSP limits where scripts and other resources may come from, but real policies often fail through `'unsafe-inline'`, permissive hosts, or old JSONP endpoints. A `SameSite` cookie attribute decides whether the browser sends a cookie on a cross-site request at all, and the default that a browser or framework applies is not always the one you expect.

**Framing and navigation.** Cross-origin pages can often be framed and can often navigate each other even when they cannot read each other's contents. That gap underlies clickjacking and several of the cross-site leak techniques.

## Vulnerability Classes

The classes below are grouped by shared root cause. For each one the question is the same: where does the application trust something it should not?

### Injection

User input crosses into an interpreter: SQL, OS commands, LDAP, XPath, a NoSQL query object, or a template engine.

- **SQL injection** happens when user input is concatenated into a query rather than passed as a bound parameter. The database cannot tell data from code once they share a string. Detection often starts with a single quote and a change in the response. The fix is parameterized queries, and ORMs are not automatically safe if they are given raw query fragments.
- **Server-side template injection** happens when user input is rendered as part of a template. Many template engines let the template reach objects in the server's runtime, and walking that object graph can end at a command. It is often more severe than cross-site scripting, and it is easy to mis-rate as one.
- **XML external entities** abuse XML's ability to load external content, which can read local files or make outbound requests from the server.
- **Path traversal** happens when a file path built from user input escapes the directory it was meant to stay in.

### Cross-Site Scripting

Cross-site scripting happens when data reaches a browser execution context without encoding suited to that context. The types are:

- **Reflected**: the payload comes in the request and is echoed back. The victim has to be tricked into following a crafted link.
- **Stored**: the payload is saved and shown to every viewer, including administrators. It is usually more serious, because no delivery step is needed.
- **DOM-based**: client-side script reads an attacker-controlled source, such as the URL, and writes it into a dangerous sink. The whole flow happens in the browser, so server logs never see it.

Context decides the defense. Text in an HTML body, an HTML attribute, a JavaScript string, and a URL each need different encoding. One universal encoder is not correct for all of them. A sanitizer can also be defeated by mutation XSS, where the browser's parser rewrites markup that looked safe into something executable.

The finding is not the alert box. It is what the script can do as the victim, such as issuing authenticated requests from their browser. `HttpOnly` cookies block reading the session directly, but they do not block acting with it.

### Identity, Session, and Access

- **Broken access control and IDOR** happen when the server checks that a user is logged in but not that they own the object in the request. Changing an ID in a URL is the simplest form. Function-level access control has the same shape: the check is missing on an endpoint the UI never shows.
- **CSRF** forges the victim's browser into sending a state-changing request on ambient cookies alone. `SameSite=Lax` closes many cases, but a state-changing `GET` endpoint can still be reached from a top-level navigation, so do not treat a framework default as proof the problem is solved.
- **Authentication and session flaws** include weak login flows, predictable or long-lived session tokens, and password reset flows that can be abused for account takeover.
- **JWT and OAuth** flaws come from trusting claims without verifying the signature, the algorithm, or the redirect target. A token is only as trustworthy as the check that accepts it.

### Client-Side Logic

- **Prototype pollution** works because JavaScript objects inherit from a shared prototype. Writing one property into the prototype changes every object that inherits it, which can alter the application's own logic.
- **Clickjacking** places the target page in an invisible frame over a decoy, so the user's click lands on the real button.
- **Cross-site leaks** use timing, error messages, and framing to learn cross-origin state, such as whether a user is logged in to a site, without reading its contents.

### Server-Side Processing

- **Server-side request forgery** makes the server fetch a URL the attacker chose. The target can be an internal service or a cloud metadata endpoint, which is reachable only from inside. Filters on the URL fail for the same reason as before: the filter and the HTTP client parse the address differently.
- **File upload** fails at three independent points: what type the file really is, where it is stored, and what processing does to it. A file that passes validation as an image can still become stored cross-site scripting if it is served as HTML or SVG.
- **Deserialization** becomes code execution when the deserializer builds objects of classes the attacker chooses, and some of those classes do something dangerous when they are created or destroyed.

### Protocol and Infrastructure

- **Request smuggling** uses a disagreement between a front-end proxy and a back-end server about where one request ends and the next begins. The attacker's bytes become the prefix of someone else's request.
- **Web cache poisoning** gets a dangerous response stored under a cache key that a victim later receives. The key often leaves out a header the response depends on.
- **Host header and CORS misconfiguration** come from trusting names and origins that the attacker can influence. **Subdomain takeover** happens when a DNS record points at a service that no longer exists, so an attacker can claim it.
- **WebSockets and GraphQL** each carry their own authorization gaps. The WebSocket handshake is an HTTP request, but the messages after it are not HTTP, so checks applied to requests can be missing from messages. GraphQL resolvers can each have their own authorization, and a missing check on one field exposes it.

### Logic and Availability

- **Business logic flaws** break an assumption about the workflow, such as applying a discount twice or skipping a payment step. No scanner finds these easily, because the code works as written.
- **Race conditions** exploit the gap between checking a condition and acting on it. Two requests sent together can both pass the check.
- **Resource exhaustion and ReDoS** use inputs that cause the server to do disproportionate work. A regular expression with nested quantifiers can take exponential time on a crafted string.

### Cryptography

Most cryptography failures are misuse rather than broken algorithms: passwords stored with fast hashes, encryption modes without integrity checks, keys generated from predictable sources, and tokens built from guessable data.

## Using This Well

Learn by breaking things you own. Set up a deliberately vulnerable application in a local lab, reproduce one class, then fix it and confirm the fix holds. Then try the same class in a different framework, because the root cause stays the same while the details change. Only test systems you are authorized to test.

Write up what you find. A finding explained clearly, with the root cause, the impact, and the fix, is how the knowledge gets used by the people who need it.

## Sources

The PortSwigger Web Security Academy is the canonical source for mechanisms and labs, and the best place for a beginner to practise. _The Web Application Hacker's Handbook_ covers methodology and the edge cases the Academy does not. _The Tangled Web_ explains the browser security model behind most of the client-side material. _Hacking APIs_ covers API-specific reconnaissance and attack workflow. The OWASP Top 10, the OWASP API Security Top 10, and the OWASP Testing Guide fill in the rest.

---

> "If I have seen further, it is by standing on the shoulders of giants."
>
> — Isaac Newton

---

## Resources & References:

- [PortSwigger Web Security Academy](https://portswigger.net/web-security)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP API Security Top 10](https://owasp.org/API-Security/)
- [OWASP Web Security Testing Guide](https://owasp.org/www-project-web-security-testing-guide/)
