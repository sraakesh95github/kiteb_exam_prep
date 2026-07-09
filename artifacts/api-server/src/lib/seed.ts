import { db, certificationTypesTable, certificationsTable, questionsTable, answerChoicesTable } from "@workspace/db";
import { logger } from "./logger";

export async function seedIfEmpty() {
  const existing = await db.select().from(certificationTypesTable).limit(1);
  if (existing.length > 0) return;

  logger.info("Seeding initial exam data...");

  const [cloudType] = await db.insert(certificationTypesTable).values({ name: "Cloud Computing" }).returning();
  const [securityType] = await db.insert(certificationTypesTable).values({ name: "Cybersecurity" }).returning();
  const [devopsType] = await db.insert(certificationTypesTable).values({ name: "DevOps" }).returning();

  const [awsSAA] = await db.insert(certificationsTable).values({
    name: "AWS Solutions Architect Associate",
    certificationTypeId: cloudType.id,
  }).returning();

  const [awsCP] = await db.insert(certificationsTable).values({
    name: "AWS Cloud Practitioner",
    certificationTypeId: cloudType.id,
  }).returning();

  const [comptiaSecPlus] = await db.insert(certificationsTable).values({
    name: "CompTIA Security+",
    certificationTypeId: securityType.id,
  }).returning();

  await db.insert(certificationsTable).values({
    name: "Certified Kubernetes Administrator",
    certificationTypeId: devopsType.id,
  }).returning();

  // AWS Solutions Architect - Questions
  const [q1] = await db.insert(questionsTable).values({
    certificationId: awsSAA.id,
    questionText: "A company needs to store data that is accessed infrequently but must be immediately available when needed. Which Amazon S3 storage class best meets this requirement?",
    questionType: "single",
    explanation: "S3 Standard-IA (Infrequent Access) is designed for data that is accessed less frequently but requires rapid access when needed. It provides the same high durability, throughput, and low latency as S3 Standard, but with a lower per-GB storage price and a per-GB retrieval fee.",
  }).returning();

  await db.insert(answerChoicesTable).values([
    { questionId: q1.id, choiceText: "Amazon S3 Standard", isCorrect: false, reasoning: "S3 Standard is ideal for frequently accessed data and has higher storage costs than Standard-IA. It's not the best fit for infrequently accessed data." },
    { questionId: q1.id, choiceText: "Amazon S3 Standard-IA", isCorrect: true, reasoning: "S3 Standard-IA is optimized for data that is accessed less frequently but requires rapid access when needed, offering lower storage costs with a retrieval fee." },
    { questionId: q1.id, choiceText: "Amazon S3 Glacier", isCorrect: false, reasoning: "Glacier is for archival storage with retrieval times of minutes to hours. It does not provide immediate access, making it unsuitable for this requirement." },
    { questionId: q1.id, choiceText: "Amazon S3 One Zone-IA", isCorrect: false, reasoning: "One Zone-IA stores data in a single Availability Zone, making it less resilient. Standard-IA with multi-AZ redundancy is the better choice for critical infrequently accessed data." },
  ]);

  const [q2] = await db.insert(questionsTable).values({
    certificationId: awsSAA.id,
    questionText: "Which AWS services can be used to decouple application components? (Select TWO)",
    questionType: "multi",
    explanation: "SQS and SNS are the primary AWS services for decoupling application components. SQS provides message queuing for asynchronous processing, while SNS provides pub/sub messaging for broadcasting messages to multiple subscribers.",
  }).returning();

  await db.insert(answerChoicesTable).values([
    { questionId: q2.id, choiceText: "Amazon SQS", isCorrect: true, reasoning: "SQS (Simple Queue Service) is a fully managed message queuing service that enables decoupling of application components by allowing asynchronous communication between them." },
    { questionId: q2.id, choiceText: "Amazon SNS", isCorrect: true, reasoning: "SNS (Simple Notification Service) enables decoupling via pub/sub messaging, allowing one component to broadcast messages to multiple subscribers without direct dependencies." },
    { questionId: q2.id, choiceText: "Amazon EC2", isCorrect: false, reasoning: "EC2 is a compute service, not a messaging or queuing service. It does not inherently decouple application components." },
    { questionId: q2.id, choiceText: "Amazon RDS", isCorrect: false, reasoning: "RDS is a relational database service. While databases can be shared between components, RDS itself is not a decoupling mechanism." },
    { questionId: q2.id, choiceText: "Amazon VPC", isCorrect: false, reasoning: "VPC is a networking service for isolating resources. It provides network-level separation but does not decouple application components." },
  ]);

  const [q3] = await db.insert(questionsTable).values({
    certificationId: awsSAA.id,
    questionText: "A company wants to ensure high availability for its web application. Which AWS feature allows traffic to be distributed across multiple Availability Zones?",
    questionType: "single",
    explanation: "An Application Load Balancer (ALB) automatically distributes incoming application traffic across multiple targets in multiple Availability Zones, ensuring high availability and fault tolerance.",
  }).returning();

  await db.insert(answerChoicesTable).values([
    { questionId: q3.id, choiceText: "AWS Auto Scaling", isCorrect: false, reasoning: "Auto Scaling adjusts the number of EC2 instances based on demand but does not itself distribute traffic across Availability Zones." },
    { questionId: q3.id, choiceText: "Application Load Balancer", isCorrect: true, reasoning: "An ALB distributes incoming traffic across multiple targets (EC2 instances, containers, IPs) in multiple AZs, providing high availability and fault tolerance." },
    { questionId: q3.id, choiceText: "Amazon CloudFront", isCorrect: false, reasoning: "CloudFront is a CDN that distributes content globally to edge locations, reducing latency. It does not distribute traffic across Availability Zones within a region." },
    { questionId: q3.id, choiceText: "Amazon Route 53", isCorrect: false, reasoning: "Route 53 is a DNS service that can route traffic using various routing policies, but the ALB is specifically designed to distribute traffic across AZs at the application layer." },
  ]);

  // AWS Cloud Practitioner - Questions
  const [q4] = await db.insert(questionsTable).values({
    certificationId: awsCP.id,
    questionText: "What is the AWS shared responsibility model?",
    questionType: "single",
    explanation: "The AWS shared responsibility model defines what AWS manages (security OF the cloud) versus what the customer manages (security IN the cloud). AWS is responsible for the infrastructure, while customers are responsible for their data, applications, and configurations.",
  }).returning();

  await db.insert(answerChoicesTable).values([
    { questionId: q4.id, choiceText: "AWS is responsible for all security, including customer data", isCorrect: false, reasoning: "This is incorrect. Customers are always responsible for securing their own data and applications running on AWS." },
    { questionId: q4.id, choiceText: "AWS manages security of the cloud; customers manage security in the cloud", isCorrect: true, reasoning: "This correctly describes the shared responsibility model. AWS secures the underlying infrastructure (hardware, software, networking), while customers secure their data, applications, OS configurations, and access management." },
    { questionId: q4.id, choiceText: "Customers are responsible for all security", isCorrect: false, reasoning: "This is incorrect. AWS takes responsibility for the security of the underlying cloud infrastructure including hardware, software, networking, and facilities." },
    { questionId: q4.id, choiceText: "Security responsibility is divided equally between AWS and customers", isCorrect: false, reasoning: "The division is not equal — it depends on the service type (IaaS, PaaS, SaaS). The correct model is 'of the cloud' vs 'in the cloud'." },
  ]);

  // CompTIA Security+ - Questions
  const [q5] = await db.insert(questionsTable).values({
    certificationId: comptiaSecPlus.id,
    questionText: "Which of the following attack types involves an attacker intercepting communications between two parties without their knowledge?",
    questionType: "single",
    explanation: "A Man-in-the-Middle (MitM) attack occurs when an attacker secretly intercepts and potentially alters communications between two parties who believe they are communicating directly with each other.",
  }).returning();

  await db.insert(answerChoicesTable).values([
    { questionId: q5.id, choiceText: "Phishing", isCorrect: false, reasoning: "Phishing is a social engineering attack that tricks users into revealing credentials via fraudulent emails or websites. It does not involve intercepting communications." },
    { questionId: q5.id, choiceText: "Man-in-the-Middle (MitM)", isCorrect: true, reasoning: "A MitM attack involves an attacker positioning themselves between two communicating parties to intercept, read, or alter traffic without either party's knowledge." },
    { questionId: q5.id, choiceText: "SQL Injection", isCorrect: false, reasoning: "SQL Injection is an attack where malicious SQL code is inserted into input fields to manipulate a database. It does not involve intercepting communications." },
    { questionId: q5.id, choiceText: "Denial of Service (DoS)", isCorrect: false, reasoning: "A DoS attack overwhelms a system to make it unavailable. It does not involve intercepting communications between parties." },
  ]);

  const [q6] = await db.insert(questionsTable).values({
    certificationId: comptiaSecPlus.id,
    questionText: "Which of the following are examples of multi-factor authentication (MFA) factors? (Select TWO)",
    questionType: "multi",
    explanation: "MFA requires two or more verification factors from different categories: something you know (password/PIN), something you have (smart card/token), and something you are (biometrics). Using factors from different categories strengthens security.",
  }).returning();

  await db.insert(answerChoicesTable).values([
    { questionId: q6.id, choiceText: "A password (something you know)", isCorrect: true, reasoning: "A password is a 'something you know' factor — one of the three primary MFA categories. It qualifies as an MFA factor when combined with another category." },
    { questionId: q6.id, choiceText: "A fingerprint scan (something you are)", isCorrect: true, reasoning: "A fingerprint is a biometric 'something you are' factor. Combined with a password or token, it creates strong multi-factor authentication." },
    { questionId: q6.id, choiceText: "A username", isCorrect: false, reasoning: "A username is an identifier, not an authentication factor. It establishes who you are claiming to be but does not verify your identity." },
    { questionId: q6.id, choiceText: "An IP address", isCorrect: false, reasoning: "An IP address is not a standard MFA factor. While it can be used for context-based authentication, it is not one of the three primary factor categories." },
    { questionId: q6.id, choiceText: "A security question answer", isCorrect: false, reasoning: "Security questions are considered weak authentication as they are typically guessable and are classified as another 'something you know' factor, not a separate category for MFA." },
  ]);

  logger.info("Seed data inserted successfully");
}
