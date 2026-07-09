import { db, flashcardDecksTable, flashcardsTable, certificationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

export async function seedFlashcardsIfNeeded() {
  const existing = await db.select().from(flashcardDecksTable).limit(1);
  if (existing.length > 0) return;

  logger.info("Seeding preset flashcard decks...");

  const allCerts = await db.select().from(certificationsTable);
  const awsSAA = allCerts.find(c => c.name === "AWS Solutions Architect Associate");
  const comptia = allCerts.find(c => c.name === "CompTIA Security+");
  const ccaf = allCerts.find(c => c.name === "Claude Certified Architect – Foundations (CCA-F)");

  if (awsSAA) await seedDeck("AWS SAA – Key Services", awsSAA.id, awsSAACards);
  if (comptia) await seedDeck("CompTIA Security+ – Core Concepts", comptia.id, comptiaCards);
  if (ccaf) await seedDeck("CCA-F – Agentic Architecture", ccaf.id, ccafCards);

  logger.info("Flashcard seed complete");
}

async function seedDeck(name: string, certId: number, cards: { front: string; back: string }[]) {
  const [deck] = await db.insert(flashcardDecksTable).values({
    name,
    certificationId: certId,
    isPreset: true,
  }).returning();
  await db.insert(flashcardsTable).values(cards.map(c => ({ ...c, deckId: deck.id })));
}

const awsSAACards: { front: string; back: string }[] = [
  { front: "Amazon S3 Standard-IA", back: "Infrequent Access storage class — same low latency as S3 Standard but lower storage cost with a per-GB retrieval fee. Best for data accessed less than once a month." },
  { front: "Amazon S3 Glacier", back: "Low-cost archival storage with retrieval times of minutes (Expedited), hours (Standard), or 5–12 hours (Bulk). Not suitable for immediately available data." },
  { front: "Amazon SQS", back: "Simple Queue Service — fully managed message queue that decouples application components. Messages persist until explicitly deleted. Supports Standard (at-least-once) and FIFO (exactly-once) queues." },
  { front: "Amazon SNS", back: "Simple Notification Service — pub/sub messaging. One publisher can fan out messages to many subscribers (SQS queues, Lambda, email, HTTP endpoints) simultaneously." },
  { front: "Application Load Balancer (ALB)", back: "Layer 7 load balancer that distributes HTTP/HTTPS traffic across targets in multiple Availability Zones. Supports path-based and host-based routing, WebSockets, and sticky sessions." },
  { front: "AWS Auto Scaling", back: "Automatically adds or removes EC2 instances based on CloudWatch metrics, schedules, or predictive scaling. Maintains a minimum number of healthy instances for high availability." },
  { front: "Amazon EBS Provisioned IOPS (io1/io2)", back: "Block storage designed for I/O-intensive workloads. Supports up to 64,000 IOPS per volume. Ideal for databases (MySQL, Oracle, SQL Server) requiring consistent low-latency performance." },
  { front: "IAM Role", back: "An AWS identity with permission policies that can be assumed temporarily by EC2 instances, Lambda functions, or other AWS services. Provides temporary STS credentials — no long-term access keys." },
  { front: "IAM User", back: "An AWS identity representing a person or application with long-term credentials (password and/or access keys). Recommended only for human users or legacy integrations; prefer roles for services." },
  { front: "RDS Read Replica", back: "An asynchronous read-only copy of an RDS database. Offloads SELECT queries from the primary instance to improve read throughput. Can be promoted to standalone if the primary fails." },
  { front: "RDS Multi-AZ", back: "Synchronous standby replica in a different Availability Zone for failover only. The standby is not accessible for reads. Failover is automatic (typically 1–2 minutes)." },
  { front: "Amazon CloudFront", back: "Global CDN with 400+ edge locations. Caches static and dynamic content close to users. Reduces latency and offloads origin servers. Integrates with S3, ALB, EC2, and custom origins." },
  { front: "NAT Gateway", back: "Managed service placed in a public subnet that lets private subnet EC2 instances initiate outbound internet connections (e.g. for software updates) while blocking unsolicited inbound connections." },
  { front: "Security Group", back: "Stateful virtual firewall at the instance/ENI level. Only allow rules (no deny). Return traffic is automatically permitted. Applied to individual EC2 instances or resources." },
  { front: "Network ACL (NACL)", back: "Stateless firewall at the subnet level. Supports both allow and deny rules evaluated in numerical order. Both inbound and outbound rules must be configured for two-way traffic." },
  { front: "AWS CloudTrail", back: "Records all API calls made in an AWS account — who, what, when, and from where. Essential for security auditing, compliance, and incident investigation. Delivers logs to S3." },
  { front: "Amazon DynamoDB", back: "Fully managed NoSQL key-value and document database with single-digit millisecond latency at any scale. Automatically scales throughput and storage. Serverless option available." },
  { front: "AWS Fargate", back: "Serverless compute engine for containers. Run ECS or EKS tasks without provisioning or managing EC2 instances. Define CPU and memory requirements; AWS handles the underlying infrastructure." },
  { front: "Amazon Aurora", back: "MySQL/PostgreSQL-compatible relational database that auto-scales storage up to 128 TB, replicates 6 copies across 3 AZs, and provides sub-30-second automatic failover." },
  { front: "AWS WAF", back: "Web Application Firewall that protects against SQL injection, XSS, and other OWASP Top 10 threats. Rules can filter by IP, headers, URI, body content. Integrates with ALB and CloudFront." },
];

const comptiaCards: { front: string; back: string }[] = [
  { front: "Man-in-the-Middle (MitM) Attack", back: "Attacker secretly intercepts and potentially alters communications between two parties who believe they are communicating directly. Common mitigations: TLS/HTTPS, certificate pinning, mutual authentication." },
  { front: "Multi-Factor Authentication (MFA)", back: "Requires two or more verification factors from different categories: something you know (password), something you have (token/smart card), something you are (biometrics). Drastically reduces credential theft risk." },
  { front: "Symmetric Encryption", back: "Uses the same secret key for both encryption and decryption. Fast — used for bulk data. Examples: AES-256, 3DES. Main challenge: secure key exchange between parties." },
  { front: "Asymmetric Encryption", back: "Uses a key pair: public key (shareable) encrypts; private key (secret) decrypts. Solves key distribution problem. Examples: RSA, ECC. Slower than symmetric — typically used for key exchange or signatures." },
  { front: "Certificate Authority (CA)", back: "Trusted third party that issues and signs digital certificates. Validates that a public key belongs to the named entity. Signs certs with its own private key so relying parties can verify authenticity." },
  { front: "SHA-256", back: "Cryptographic hash function (SHA-2 family) producing a 256-bit digest. No known practical collision attacks. Standard for digital signatures, TLS certificates, and code signing. Replaced deprecated SHA-1." },
  { front: "SIEM", back: "Security Information and Event Management — aggregates and correlates logs from across the environment in real time. Detects patterns indicating security incidents. Examples: Splunk, Microsoft Sentinel, IBM QRadar." },
  { front: "Role-Based Access Control (RBAC)", back: "Assigns permissions to organizational roles (e.g. 'nurse', 'manager') rather than individuals. Users inherit permissions from their role(s). Scalable for large organizations." },
  { front: "Zero Trust", back: "Security model: 'Never trust, always verify.' No user, device, or network segment is inherently trusted — even inside the perimeter. Every access request is authenticated, authorized, and continuously validated." },
  { front: "Defense in Depth", back: "Layered security strategy using multiple independent controls (physical, technical, administrative). If one layer fails, others remain. Increases attacker cost and detection opportunity." },
  { front: "Phishing", back: "Social engineering attack using fraudulent emails/messages to trick victims into revealing credentials or installing malware. Spear phishing targets specific individuals. Vishing uses voice/phone calls." },
  { front: "Pretexting", back: "Social engineering technique where attacker fabricates a scenario (pretext) and impersonates a trusted person (IT support, auditor) to manipulate victims into disclosing information or granting access." },
  { front: "Recovery Point Objective (RPO)", back: "Maximum acceptable data loss measured in time. If RPO = 1 hour, backups must occur at least hourly. Drives backup frequency decisions." },
  { front: "Recovery Time Objective (RTO)", back: "Maximum acceptable downtime after a disaster — how long the system can be unavailable before unacceptable business impact. Drives redundancy and failover strategy." },
  { front: "WPA3", back: "Latest Wi-Fi security standard (2018). Uses SAE (Simultaneous Authentication of Equals) replacing PSK — resistant to offline dictionary attacks. Provides perfect forward secrecy. Recommended for all new deployments." },
  { front: "Public Key Infrastructure (PKI)", back: "Framework of policies, procedures, hardware, and software for issuing, managing, distributing, and revoking digital certificates. Components: CA, RA, certificate store, CRL/OCSP." },
  { front: "SAML 2.0", back: "Security Assertion Markup Language — XML-based protocol for enterprise SSO federation. Identity Provider (IdP) asserts user identity to Service Provider (SP) via signed XML assertions." },
  { front: "Attribute-Based Access Control (ABAC)", back: "Makes access decisions based on attributes of users (department, clearance), resources (sensitivity, type), and environment (time, location). More granular and flexible than RBAC." },
  { front: "File Integrity Monitoring (FIM)", back: "Monitors critical files and system configurations by tracking cryptographic hashes. Alerts when files change unexpectedly — detects malware installation or unauthorized system changes." },
  { front: "Honeypot", back: "Decoy system designed to attract attackers. Any access is suspicious by definition. Provides early warning of attacks and intelligence on attacker tactics, techniques, and procedures (TTPs)." },
];

const ccafCards: { front: string; back: string }[] = [
  { front: "Agentic Loop", back: "The request-inspect-execute cycle that powers autonomous Claude agents. Call Claude → check stop_reason → if 'tool_use': execute tool, append result, repeat → if 'end_turn': return final response." },
  { front: "stop_reason: 'tool_use'", back: "Claude wants to invoke a tool. The application must execute the requested tool, append the result as a tool_result block (with matching tool_use_id), and call Claude again." },
  { front: "stop_reason: 'end_turn'", back: "Claude has finished its task and returned a final response. The agentic loop must terminate here and return Claude's response to the caller." },
  { front: "tool_use_id", back: "Unique identifier on each tool_use content block. Must be included in the corresponding tool_result block so Claude can correlate which result belongs to which tool call." },
  { front: "Prompt Injection", back: "Attack where malicious instructions are embedded in external content Claude reads (documents, web pages, emails). Attempts to override Claude's behavior. Defense: treat all external data as untrusted." },
  { front: "Minimal Footprint Principle", back: "Agentic systems should request only necessary permissions, prefer reversible actions over irreversible ones, and pause for human confirmation before high-impact irreversible operations." },
  { front: "MCP (Model Context Protocol)", back: "Standardized protocol for connecting AI models to external tools and data sources. Defines how MCP servers expose tools and how clients (Claude agents) discover and invoke them." },
  { front: "PostToolUse Hook", back: "Intercepts tool results after execution but before Claude receives them. Enables transformation, normalization, or enrichment of results — e.g. converting Unix timestamps to ISO 8601." },
  { front: "PreToolUse Hook", back: "Intercepts tool calls before execution. Enables compliance enforcement — e.g. blocking refunds > $500, redirecting to human escalation. Provides deterministic guarantees unlike prompt instructions." },
  { front: "Prompt Caching", back: "Claude API feature that reuses computation for stable prompt prefixes. Reduces latency and cost when the same large context (system prompt, document) is reused across many requests." },
  { front: "Orchestrator-Subagent Pattern", back: "Multi-agent architecture: an orchestrator Claude decomposes tasks and delegates to specialist subagents. Each subagent has scoped tools relevant to its role. Orchestrator synthesizes results." },
  { front: "tool_choice: 'any'", back: "Forces Claude to call at least one tool rather than responding conversationally. Use when a tool call is mandatory for the workflow to proceed correctly." },
  { front: "tool_choice: 'auto'", back: "Lets Claude decide whether to call a tool or respond in text. Use when tool use is optional and Claude should apply its own judgment about what the situation requires." },
  { front: "Forced Tool Selection", back: "tool_choice: {type: 'tool', name: 'X'} — forces Claude to call a specific named tool first. Use when a specific initialization step (e.g. extract_metadata) must always happen before other tools." },
  { front: "Prompt Chaining", back: "Task decomposition pattern where a complex workflow is broken into a fixed sequence of steps. Output of each step feeds the next. Best for predictable, structured tasks with known step order." },
  { front: "Dynamic Adaptive Decomposition", back: "Claude plans and adjusts subtasks based on what is discovered at each step. Best for open-ended tasks where the correct path is unknown upfront and must be determined as the work progresses." },
  { front: "fork_session", back: "Claude Code feature that creates an independent branch from the current session's state. Enables parallel exploration of different approaches from a shared analysis baseline." },
  { front: "RAG (Retrieval-Augmented Generation)", back: "Retrieves relevant documents from a knowledge base at query time and includes them in Claude's context. Grounds responses in current, proprietary data without fine-tuning the model." },
  { front: "Extended Thinking", back: "Claude reasons through a problem in a dedicated scratchpad before producing the final response. Improves accuracy on complex multi-step reasoning, math, and trade-off analysis tasks." },
  { front: "Context Window vs max_tokens", back: "Context window: total token capacity for input + output combined (e.g. 200K). max_tokens: per-request limit on output generation. Available output = context_window − input_tokens." },
];
