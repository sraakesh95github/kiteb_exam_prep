import { db, certificationTypesTable, certificationsTable, questionsTable, answerChoicesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";
import { seedCCAFIfNeeded } from "./seed-ccaf";
import { seedFlashcardsIfNeeded } from "./seed-flashcards";

export async function seedIfEmpty() {
  const existing = await db.select().from(certificationTypesTable).limit(1);
  if (existing.length > 0) {
    await enrichQuestionsIfNeeded();
    await seedCCAFIfNeeded();
    await seedFlashcardsIfNeeded();
    return;
  }

  logger.info("Seeding initial exam data...");

  const [cloudType] = await db.insert(certificationTypesTable).values({ name: "Cloud Computing" }).returning();
  const [securityType] = await db.insert(certificationTypesTable).values({ name: "Cybersecurity" }).returning();
  const [devopsType] = await db.insert(certificationTypesTable).values({ name: "DevOps" }).returning();

  const [awsSAA] = await db.insert(certificationsTable).values({
    name: "AWS Solutions Architect Associate",
    certificationTypeId: cloudType.id,
  }).returning();

  await db.insert(certificationsTable).values({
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

  await seedAwsSAAQuestions(awsSAA.id);
  await seedCompTIAQuestions(comptiaSecPlus.id);
  await seedCCAFIfNeeded();
  await seedFlashcardsIfNeeded();

  logger.info("Seed data inserted successfully");
}

async function enrichQuestionsIfNeeded() {
  const allCerts = await db.select().from(certificationsTable);
  const awsSAA = allCerts.find(c => c.name === "AWS Solutions Architect Associate");
  const comptia = allCerts.find(c => c.name === "CompTIA Security+");

  if (awsSAA) {
    const existing = await db.select().from(questionsTable).where(eq(questionsTable.certificationId, awsSAA.id));
    if (existing.length < 20) {
      logger.info("Enriching AWS SAA questions...");
      await db.delete(questionsTable).where(eq(questionsTable.certificationId, awsSAA.id));
      await seedAwsSAAQuestions(awsSAA.id);
    }
  }

  if (comptia) {
    const existing = await db.select().from(questionsTable).where(eq(questionsTable.certificationId, comptia.id));
    if (existing.length < 20) {
      logger.info("Enriching CompTIA Security+ questions...");
      await db.delete(questionsTable).where(eq(questionsTable.certificationId, comptia.id));
      await seedCompTIAQuestions(comptia.id);
    }
  }
}

async function seedAwsSAAQuestions(certId: number) {
  const questions = [
    {
      questionText: "A company needs to store data that is accessed infrequently but must be immediately available when needed. Which Amazon S3 storage class best meets this requirement?",
      questionType: "single" as const,
      explanation: "S3 Standard-IA (Infrequent Access) is designed for data that is accessed less frequently but requires rapid access when needed. It provides the same high durability as S3 Standard but at lower storage cost, with a per-GB retrieval fee.",
      choices: [
        { choiceText: "Amazon S3 Standard", isCorrect: false, reasoning: "S3 Standard is ideal for frequently accessed data and has higher storage costs. It's not the best fit for infrequently accessed data." },
        { choiceText: "Amazon S3 Standard-IA", isCorrect: true, reasoning: "Standard-IA is optimized for data accessed less frequently but requiring rapid access, offering lower storage costs with a retrieval fee." },
        { choiceText: "Amazon S3 Glacier", isCorrect: false, reasoning: "Glacier is for archival storage with retrieval times of minutes to hours. It does not provide immediate access." },
        { choiceText: "Amazon S3 One Zone-IA", isCorrect: false, reasoning: "One Zone-IA stores data in a single AZ, making it less resilient. Standard-IA with multi-AZ redundancy is better for critical data." },
      ],
    },
    {
      questionText: "Which AWS services can be used to decouple application components? (Select TWO)",
      questionType: "multi" as const,
      explanation: "SQS and SNS are the primary AWS services for decoupling application components. SQS provides message queuing for asynchronous processing, while SNS provides pub/sub messaging for broadcasting to multiple subscribers.",
      choices: [
        { choiceText: "Amazon SQS", isCorrect: true, reasoning: "SQS is a fully managed message queuing service that enables decoupling by allowing asynchronous communication between components." },
        { choiceText: "Amazon SNS", isCorrect: true, reasoning: "SNS enables decoupling via pub/sub messaging, allowing one component to broadcast messages to multiple subscribers without direct dependencies." },
        { choiceText: "Amazon EC2", isCorrect: false, reasoning: "EC2 is a compute service, not a messaging or queuing service. It does not inherently decouple application components." },
        { choiceText: "Amazon RDS", isCorrect: false, reasoning: "RDS is a relational database service, not a decoupling mechanism." },
        { choiceText: "Amazon VPC", isCorrect: false, reasoning: "VPC is a networking service for isolating resources, not for decoupling application components." },
      ],
    },
    {
      questionText: "A company wants to ensure high availability for its web application. Which AWS feature allows traffic to be distributed across multiple Availability Zones?",
      questionType: "single" as const,
      explanation: "An Application Load Balancer (ALB) automatically distributes incoming traffic across multiple targets in multiple Availability Zones, ensuring high availability and fault tolerance.",
      choices: [
        { choiceText: "AWS Auto Scaling", isCorrect: false, reasoning: "Auto Scaling adjusts the number of EC2 instances based on demand but does not itself distribute traffic across Availability Zones." },
        { choiceText: "Application Load Balancer", isCorrect: true, reasoning: "An ALB distributes incoming traffic across multiple targets in multiple AZs, providing high availability and fault tolerance." },
        { choiceText: "Amazon CloudFront", isCorrect: false, reasoning: "CloudFront is a CDN that distributes content globally to edge locations, not across AZs within a region." },
        { choiceText: "Amazon Route 53", isCorrect: false, reasoning: "Route 53 is a DNS service. While it can route traffic, ALB is specifically designed to distribute traffic across AZs at the application layer." },
      ],
    },
    {
      questionText: "A solutions architect needs to choose a storage option for a database that requires high-performance IOPS. Which AWS storage service is most suitable?",
      questionType: "single" as const,
      explanation: "Amazon EBS Provisioned IOPS SSD (io1/io2) is designed for I/O-intensive workloads such as databases. It allows you to provision a specific IOPS level up to 64,000 IOPS per volume, making it the best fit for high-performance database storage.",
      choices: [
        { choiceText: "Amazon S3", isCorrect: false, reasoning: "S3 is object storage accessed via APIs, not a block storage device. It is not suitable for database I/O with high IOPS requirements." },
        { choiceText: "Amazon EBS Provisioned IOPS SSD", isCorrect: true, reasoning: "EBS io1/io2 volumes are designed for I/O-intensive databases, allowing provisioned IOPS up to 64,000 per volume for consistent high performance." },
        { choiceText: "Amazon EFS", isCorrect: false, reasoning: "EFS is a network file system for shared access. While useful for shared storage, it does not offer the same IOPS performance as EBS io1/io2 for single-instance databases." },
        { choiceText: "Amazon S3 Glacier", isCorrect: false, reasoning: "Glacier is an archival storage service and is entirely unsuitable for active database workloads requiring high IOPS." },
      ],
    },
    {
      questionText: "A company requires its application to continue operating during an AWS region failure. Which architecture strategy best achieves this?",
      questionType: "single" as const,
      explanation: "A multi-region active-active architecture deploys the application in multiple AWS regions simultaneously. Traffic is routed to the nearest healthy region, ensuring the application remains available even if an entire region fails.",
      choices: [
        { choiceText: "Deploy in a single region with multiple Availability Zones", isCorrect: false, reasoning: "Multi-AZ protects against individual AZ failures but not an entire region outage. If the whole region fails, the application goes down." },
        { choiceText: "Use Amazon S3 Cross-Region Replication for data backup", isCorrect: false, reasoning: "S3 CRR backs up data to another region but does not keep the application running. A full multi-region deployment is required for continuous availability." },
        { choiceText: "Implement a multi-region active-active architecture", isCorrect: true, reasoning: "Active-active multi-region deploys the application in two or more regions, routing traffic via Route 53. If one region fails, traffic shifts to the other region automatically." },
        { choiceText: "Configure AWS Backup to replicate data every hour", isCorrect: false, reasoning: "AWS Backup provides data protection but does not keep the application running during a region failure. Recovery from backup takes time, creating downtime." },
      ],
    },
    {
      questionText: "Which of the following correctly describes the difference between IAM roles and IAM users?",
      questionType: "single" as const,
      explanation: "IAM users have long-term credentials (username/password, access keys) and represent a specific person or application. IAM roles are assumed temporarily by trusted entities (services, users, external accounts) and provide temporary security credentials without long-term keys.",
      choices: [
        { choiceText: "IAM users are for AWS services; IAM roles are for human users", isCorrect: false, reasoning: "This is reversed. IAM users are typically for humans or long-term programmatic access. IAM roles are assumed by services, applications, or federated users." },
        { choiceText: "IAM roles have long-term credentials; IAM users have temporary credentials", isCorrect: false, reasoning: "This is the opposite of correct. IAM users have long-term credentials. IAM roles provide temporary security credentials that expire." },
        { choiceText: "IAM users have long-term credentials; IAM roles provide temporary credentials assumed by trusted entities", isCorrect: true, reasoning: "IAM users have permanent credentials (password, access keys). IAM roles are assumed by trusted entities (EC2, Lambda, other accounts) and issue temporary STS credentials that automatically expire." },
        { choiceText: "IAM roles and IAM users are functionally identical", isCorrect: false, reasoning: "They serve different purposes. Users have persistent credentials; roles are assumed temporarily with auto-rotating credentials, making roles more secure for service-to-service communication." },
      ],
    },
    {
      questionText: "A company wants to replicate its Amazon RDS database to improve read performance. Which feature should be used?",
      questionType: "single" as const,
      explanation: "RDS Read Replicas create read-only copies of your database in the same or different region. Applications can direct read traffic to these replicas, offloading read operations from the primary database and improving overall performance.",
      choices: [
        { choiceText: "RDS Multi-AZ deployment", isCorrect: false, reasoning: "Multi-AZ creates a synchronous standby replica for failover purposes only. The standby is not accessible for reads in most RDS engines — it is purely for high availability." },
        { choiceText: "RDS Read Replicas", isCorrect: true, reasoning: "Read Replicas are asynchronous copies of your primary database that accept read traffic, offloading SELECT queries from the primary instance and scaling read throughput." },
        { choiceText: "Amazon ElastiCache", isCorrect: false, reasoning: "ElastiCache is an in-memory cache. While it can reduce database load, it is a caching layer, not a database replica. Stale data is a concern." },
        { choiceText: "Amazon Aurora Global Database", isCorrect: false, reasoning: "Aurora Global Database enables cross-region read replicas for Aurora specifically. It is not the standard RDS Read Replica feature and requires Aurora, not other RDS engines." },
      ],
    },
    {
      questionText: "A company wants to cache frequently accessed web content at edge locations to reduce latency for global users. Which AWS service should be used?",
      questionType: "single" as const,
      explanation: "Amazon CloudFront is a Content Delivery Network (CDN) that caches content at edge locations worldwide. When users request content, CloudFront serves it from the nearest edge location, dramatically reducing latency for global users.",
      choices: [
        { choiceText: "Amazon ElastiCache", isCorrect: false, reasoning: "ElastiCache is an in-memory cache for application data, not a global content delivery network. It runs within a specific AWS region, not at edge locations." },
        { choiceText: "Amazon CloudFront", isCorrect: true, reasoning: "CloudFront is AWS's CDN with 400+ edge locations globally. It caches static and dynamic content close to users, reducing latency and offloading origin servers." },
        { choiceText: "AWS Global Accelerator", isCorrect: false, reasoning: "Global Accelerator routes traffic through the AWS global network to improve performance, but it does not cache content. CloudFront is specifically designed for content caching at edge locations." },
        { choiceText: "Amazon Route 53", isCorrect: false, reasoning: "Route 53 is a DNS service that can route users geographically, but it does not cache or serve content. A CDN like CloudFront is needed for content caching." },
      ],
    },
    {
      questionText: "Which AWS service enables you to run containerized applications without managing the underlying server infrastructure?",
      questionType: "single" as const,
      explanation: "AWS Fargate is a serverless compute engine for containers. When used with ECS or EKS, Fargate removes the need to provision, configure, and manage EC2 instances — you simply define your container resources and AWS handles the infrastructure.",
      choices: [
        { choiceText: "Amazon EC2", isCorrect: false, reasoning: "EC2 requires you to manage the underlying server instances, OS patches, and capacity. It is not serverless container management." },
        { choiceText: "Amazon ECS with EC2 launch type", isCorrect: false, reasoning: "ECS with EC2 launch type still requires you to manage and maintain the EC2 instances in your cluster. The EC2 instances must be provisioned and patched by you." },
        { choiceText: "AWS Fargate", isCorrect: true, reasoning: "Fargate is a serverless compute engine for containers. You define CPU and memory for your tasks, and AWS automatically provisions, configures, and scales the underlying compute infrastructure." },
        { choiceText: "AWS Lambda", isCorrect: false, reasoning: "Lambda runs individual functions (code), not containers in the traditional sense. While Lambda supports container images, Fargate is specifically designed for long-running containerized applications." },
      ],
    },
    {
      questionText: "A developer needs a NoSQL database that scales automatically and provides single-digit millisecond latency. Which AWS service best meets these requirements?",
      questionType: "single" as const,
      explanation: "Amazon DynamoDB is a fully managed NoSQL key-value and document database that delivers consistent single-digit millisecond performance at any scale. It automatically scales throughput and storage to accommodate workload changes.",
      choices: [
        { choiceText: "Amazon RDS MySQL", isCorrect: false, reasoning: "RDS MySQL is a relational SQL database. It does not automatically scale and does not inherently provide single-digit millisecond latency at extreme scale." },
        { choiceText: "Amazon DynamoDB", isCorrect: true, reasoning: "DynamoDB is a managed NoSQL database with single-digit millisecond latency and automatic scaling of throughput and storage, making it ideal for high-performance applications." },
        { choiceText: "Amazon Redshift", isCorrect: false, reasoning: "Redshift is a data warehousing service optimized for analytical queries, not transactional single-digit millisecond latency workloads." },
        { choiceText: "Amazon ElastiCache", isCorrect: false, reasoning: "ElastiCache provides sub-millisecond latency but is an in-memory cache, not a durable primary database. Data may be lost if the cache is flushed." },
      ],
    },
    {
      questionText: "Which features does AWS Auto Scaling provide? (Select TWO)",
      questionType: "multi" as const,
      explanation: "AWS Auto Scaling automatically adjusts the number of EC2 instances based on demand (scaling out to handle peaks, scaling in to reduce costs) and ensures a minimum number of healthy instances are always running for high availability.",
      choices: [
        { choiceText: "Automatically adds or removes EC2 instances based on demand", isCorrect: true, reasoning: "Auto Scaling dynamically adjusts instance count based on CloudWatch metrics, scheduled actions, or predictive scaling, matching capacity to actual demand." },
        { choiceText: "Maintains a minimum number of healthy instances", isCorrect: true, reasoning: "Auto Scaling can be configured with a minimum instance count, replacing unhealthy instances automatically to maintain availability guarantees." },
        { choiceText: "Distributes traffic across multiple Availability Zones", isCorrect: false, reasoning: "Traffic distribution is done by a load balancer (ALB/NLB), not Auto Scaling. Auto Scaling manages instance count, not traffic routing." },
        { choiceText: "Encrypts data stored on EC2 instances", isCorrect: false, reasoning: "Encryption is managed by EBS encryption settings and KMS, not Auto Scaling. Auto Scaling manages capacity, not security configurations." },
        { choiceText: "Automatically upgrades the OS on instances", isCorrect: false, reasoning: "Auto Scaling does not patch or upgrade operating systems. OS maintenance is the customer's responsibility or can be handled by Systems Manager Patch Manager." },
      ],
    },
    {
      questionText: "A company wants to protect its web application from common web exploits such as SQL injection and cross-site scripting. Which AWS service should be used?",
      questionType: "single" as const,
      explanation: "AWS WAF (Web Application Firewall) protects web applications from common web exploits. You can create rules to filter traffic based on IP addresses, HTTP headers, body content, or URI strings, blocking SQL injection, XSS, and other OWASP Top 10 threats.",
      choices: [
        { choiceText: "AWS Shield", isCorrect: false, reasoning: "AWS Shield protects against DDoS attacks, not application-layer exploits like SQL injection or XSS. Shield Standard is automatic; Shield Advanced is for large-scale DDoS protection." },
        { choiceText: "AWS WAF", isCorrect: true, reasoning: "AWS WAF is a web application firewall that lets you create custom rules to block common web exploits including SQL injection and cross-site scripting at the application layer." },
        { choiceText: "Amazon Inspector", isCorrect: false, reasoning: "Amazon Inspector scans for vulnerabilities in EC2 instances and container images. It does not actively block runtime attacks like SQL injection or XSS." },
        { choiceText: "AWS Security Hub", isCorrect: false, reasoning: "Security Hub provides a unified view of security findings across AWS services. It is a security posture management tool, not an active traffic filtering service." },
      ],
    },
    {
      questionText: "Which AWS service provides a fully managed Kubernetes control plane?",
      questionType: "single" as const,
      explanation: "Amazon EKS (Elastic Kubernetes Service) is a fully managed service that runs the Kubernetes control plane. AWS manages the availability and scalability of the control plane nodes (API servers, etcd), while you manage your worker nodes.",
      choices: [
        { choiceText: "Amazon ECS", isCorrect: false, reasoning: "Amazon ECS is AWS's own proprietary container orchestration service, not Kubernetes. ECS uses its own task/service model rather than Kubernetes resources." },
        { choiceText: "AWS Fargate", isCorrect: false, reasoning: "Fargate is a serverless compute engine for running containers. It can be used with EKS or ECS but is not itself a Kubernetes control plane." },
        { choiceText: "Amazon EKS", isCorrect: true, reasoning: "Amazon EKS provides a fully managed Kubernetes control plane. AWS handles provisioning, scaling, and maintenance of the Kubernetes master components, leaving worker nodes to the customer." },
        { choiceText: "AWS Batch", isCorrect: false, reasoning: "AWS Batch is for batch computing workloads. It manages compute resources for batch jobs but is not a Kubernetes service." },
      ],
    },
    {
      questionText: "A company uses a VPC and wants EC2 instances in a private subnet to access the internet for software updates, without allowing inbound connections from the internet. Which solution achieves this?",
      questionType: "single" as const,
      explanation: "A NAT Gateway in a public subnet allows instances in private subnets to initiate outbound connections to the internet while preventing any unsolicited inbound connections. It provides one-way internet connectivity for private instances.",
      choices: [
        { choiceText: "Internet Gateway", isCorrect: false, reasoning: "An Internet Gateway enables two-way communication between instances with public IPs and the internet. Instances in private subnets don't have public IPs and cannot use an IGW directly." },
        { choiceText: "NAT Gateway", isCorrect: true, reasoning: "A NAT Gateway placed in a public subnet allows private subnet instances to make outbound internet connections (e.g., for updates) while blocking inbound connections initiated from the internet." },
        { choiceText: "VPC Endpoint", isCorrect: false, reasoning: "VPC Endpoints provide private connectivity to AWS services without internet traversal. They do not provide general internet access for software updates from external repositories." },
        { choiceText: "AWS Direct Connect", isCorrect: false, reasoning: "Direct Connect is a dedicated network connection from an on-premises environment to AWS. It does not provide general internet access for EC2 instances in private subnets." },
      ],
    },
    {
      questionText: "What is the difference between Security Groups and Network ACLs in AWS? (Select TWO correct statements)",
      questionType: "multi" as const,
      explanation: "Security Groups are stateful firewalls at the instance level — return traffic is automatically allowed. NACLs are stateless subnet-level firewalls — both inbound and outbound rules must be explicitly defined for each direction of traffic.",
      choices: [
        { choiceText: "Security Groups are stateful; return traffic is automatically allowed", isCorrect: true, reasoning: "Security Groups track connection state. If you allow inbound traffic, the response is automatically permitted outbound without needing an explicit outbound rule." },
        { choiceText: "Network ACLs are stateless; both inbound and outbound rules must be configured", isCorrect: true, reasoning: "NACLs evaluate each packet independently without tracking state. You must create separate rules to allow traffic in both directions for two-way communication." },
        { choiceText: "Security Groups are applied at the subnet level", isCorrect: false, reasoning: "Security Groups are applied at the instance (ENI) level, not the subnet level. NACLs are the subnet-level firewall." },
        { choiceText: "Network ACLs support allow rules only", isCorrect: false, reasoning: "NACLs support both allow and deny rules, evaluated in order by rule number. Security Groups only support allow rules — all traffic is denied by default unless explicitly allowed." },
        { choiceText: "Security Groups and NACLs both evaluate rules in priority order", isCorrect: false, reasoning: "Only NACLs evaluate rules in numerical priority order. Security Groups evaluate all rules before deciding whether to allow traffic — there is no priority ordering." },
      ],
    },
    {
      questionText: "A company wants to record all API calls made to their AWS account for compliance auditing. Which service should be used?",
      questionType: "single" as const,
      explanation: "AWS CloudTrail records API activity in your AWS account, including actions taken through the AWS Management Console, CLI, SDKs, and other services. It captures who did what, when, and from where — essential for compliance and security auditing.",
      choices: [
        { choiceText: "Amazon CloudWatch", isCorrect: false, reasoning: "CloudWatch monitors metrics and logs from applications and AWS services. It does not record API call history. CloudTrail is the service for API auditing." },
        { choiceText: "AWS CloudTrail", isCorrect: true, reasoning: "CloudTrail logs all API calls made in your AWS account, providing a complete audit trail of account activity, including the identity of the caller, time, source IP, and request parameters." },
        { choiceText: "AWS Config", isCorrect: false, reasoning: "AWS Config tracks configuration changes to AWS resources over time. While it complements CloudTrail, it does not itself record raw API calls." },
        { choiceText: "Amazon GuardDuty", isCorrect: false, reasoning: "GuardDuty is a threat detection service that analyzes logs (including CloudTrail data) to find malicious activity. It consumes CloudTrail data but does not replace it." },
      ],
    },
    {
      questionText: "An application requires a relational database that automatically scales storage and provides high availability with automated failover. Which AWS database service best fits?",
      questionType: "single" as const,
      explanation: "Amazon Aurora is a MySQL/PostgreSQL-compatible relational database that automatically scales storage from 10 GB up to 128 TB, replicates data across 3 AZs with 6 copies, and provides automatic failover in typically less than 30 seconds.",
      choices: [
        { choiceText: "Amazon RDS MySQL with Single-AZ", isCorrect: false, reasoning: "Single-AZ RDS does not provide automatic failover. Storage must be manually scaled and there is no automatic replication for high availability." },
        { choiceText: "Amazon Aurora", isCorrect: true, reasoning: "Aurora automatically grows storage in 10 GB increments up to 128 TB, replicates 6 copies of data across 3 AZs, and provides sub-30-second automatic failover for high availability." },
        { choiceText: "Amazon DynamoDB", isCorrect: false, reasoning: "DynamoDB is a NoSQL database. For relational workloads requiring SQL, joins, and ACID transactions at scale, Aurora is the appropriate relational choice." },
        { choiceText: "Amazon Redshift", isCorrect: false, reasoning: "Redshift is a data warehouse for analytical queries, not an OLTP relational database. It is not designed for high-throughput transactional workloads." },
      ],
    },
    {
      questionText: "A company wants to migrate an on-premises application to AWS and reduce operational overhead by using a platform-as-a-service (PaaS) solution. Which service should they use?",
      questionType: "single" as const,
      explanation: "AWS Elastic Beanstalk is a PaaS that handles deployment, capacity provisioning, load balancing, auto-scaling, and monitoring automatically. Developers simply upload their application code and Elastic Beanstalk manages the underlying infrastructure.",
      choices: [
        { choiceText: "Amazon EC2", isCorrect: false, reasoning: "EC2 is IaaS — you manage the OS, runtime, middleware, and application. It has significant operational overhead compared to a PaaS solution." },
        { choiceText: "AWS Elastic Beanstalk", isCorrect: true, reasoning: "Elastic Beanstalk is a fully managed PaaS that automates deployment, capacity provisioning, load balancing, and health monitoring, drastically reducing operational overhead." },
        { choiceText: "Amazon ECS", isCorrect: false, reasoning: "ECS is a container orchestration service. While it reduces some infrastructure overhead, it still requires container management and is not a fully managed PaaS for application deployment." },
        { choiceText: "Amazon S3", isCorrect: false, reasoning: "S3 is object storage, not an application hosting platform. It can host static websites but cannot run server-side application code." },
      ],
    },
    {
      questionText: "A company needs a dedicated, private network connection from its data center to AWS with consistent network performance. Which solution should be used?",
      questionType: "single" as const,
      explanation: "AWS Direct Connect provides a dedicated physical network connection from an on-premises data center to AWS. Unlike VPN (which goes over the public internet), Direct Connect uses a private fiber connection for consistent, low-latency performance.",
      choices: [
        { choiceText: "Site-to-Site VPN", isCorrect: false, reasoning: "VPN encrypts traffic over the public internet. While secure, it shares bandwidth with other internet traffic and cannot guarantee consistent latency or throughput." },
        { choiceText: "AWS Direct Connect", isCorrect: true, reasoning: "Direct Connect provides a dedicated private fiber connection between on-premises and AWS, bypassing the public internet for consistent, low-latency, high-throughput performance." },
        { choiceText: "Amazon VPC Peering", isCorrect: false, reasoning: "VPC Peering connects two VPCs within AWS, not an on-premises data center to AWS. It is for inter-VPC connectivity, not hybrid connectivity." },
        { choiceText: "AWS Transit Gateway", isCorrect: false, reasoning: "Transit Gateway is a hub for connecting multiple VPCs and on-premises networks, but it still requires either a VPN or Direct Connect as the underlying transport to on-premises." },
      ],
    },
    {
      questionText: "Which pricing model offers the highest discount for EC2 instances and requires a 1 or 3-year commitment?",
      questionType: "single" as const,
      explanation: "Reserved Instances (RIs) provide up to 72% discount compared to On-Demand pricing in exchange for a 1 or 3-year usage commitment. They are ideal for steady-state workloads with predictable usage. Savings Plans offer similar discounts with more flexibility.",
      choices: [
        { choiceText: "On-Demand Instances", isCorrect: false, reasoning: "On-Demand is the most expensive pricing model with no commitment. You pay by the second/hour with full flexibility but at the highest price." },
        { choiceText: "Spot Instances", isCorrect: false, reasoning: "Spot Instances can be cheaper (up to 90% discount) but are interruptible with 2 minutes' notice. They don't require a 1 or 3-year commitment." },
        { choiceText: "Reserved Instances", isCorrect: true, reasoning: "Reserved Instances require a 1 or 3-year commitment and provide up to 72% savings over On-Demand. They are best for predictable, steady-state workloads." },
        { choiceText: "Dedicated Hosts", isCorrect: false, reasoning: "Dedicated Hosts provide physical servers for your exclusive use (useful for licensing compliance), but they are not the most cost-effective pricing model for general workloads." },
      ],
    },
  ];

  for (const q of questions) {
    const [inserted] = await db.insert(questionsTable).values({
      certificationId: certId,
      questionText: q.questionText,
      questionType: q.questionType,
      explanation: q.explanation,
    }).returning();
    await db.insert(answerChoicesTable).values(
      q.choices.map(c => ({ ...c, questionId: inserted.id }))
    );
  }
}

async function seedCompTIAQuestions(certId: number) {
  const questions = [
    {
      questionText: "Which of the following attack types involves an attacker intercepting communications between two parties without their knowledge?",
      questionType: "single" as const,
      explanation: "A Man-in-the-Middle (MitM) attack occurs when an attacker secretly intercepts and potentially alters communications between two parties who believe they are communicating directly with each other.",
      choices: [
        { choiceText: "Phishing", isCorrect: false, reasoning: "Phishing is a social engineering attack that tricks users into revealing credentials via fraudulent emails. It does not involve intercepting communications." },
        { choiceText: "Man-in-the-Middle (MitM)", isCorrect: true, reasoning: "A MitM attack involves positioning between two parties to intercept, read, or alter traffic without either party's knowledge." },
        { choiceText: "SQL Injection", isCorrect: false, reasoning: "SQL Injection inserts malicious SQL code into input fields to manipulate databases. It does not involve intercepting communications." },
        { choiceText: "Denial of Service (DoS)", isCorrect: false, reasoning: "A DoS attack overwhelms a system to make it unavailable. It does not involve intercepting communications between parties." },
      ],
    },
    {
      questionText: "Which of the following are examples of multi-factor authentication (MFA) factors? (Select TWO)",
      questionType: "multi" as const,
      explanation: "MFA requires two or more verification factors from different categories: something you know (password), something you have (smart card/token), and something you are (biometrics).",
      choices: [
        { choiceText: "A password (something you know)", isCorrect: true, reasoning: "A password is a 'something you know' factor — one of the three primary MFA categories. It qualifies when combined with another category." },
        { choiceText: "A fingerprint scan (something you are)", isCorrect: true, reasoning: "A fingerprint is a biometric 'something you are' factor. Combined with a password or token, it creates strong multi-factor authentication." },
        { choiceText: "A username", isCorrect: false, reasoning: "A username is an identifier, not an authentication factor. It establishes who you claim to be but doesn't verify identity." },
        { choiceText: "An IP address", isCorrect: false, reasoning: "An IP address is not a standard MFA factor. It can provide context-based authentication hints but is not one of the three primary factor categories." },
        { choiceText: "A security question answer", isCorrect: false, reasoning: "Security questions are another 'something you know' factor, making them the same category as a password — not a separate MFA factor." },
      ],
    },
    {
      questionText: "What is the primary difference between symmetric and asymmetric encryption?",
      questionType: "single" as const,
      explanation: "Symmetric encryption uses the same key to encrypt and decrypt data, making it faster but requiring secure key exchange. Asymmetric encryption uses a key pair (public/private) — data encrypted with the public key can only be decrypted with the private key, solving the key distribution problem.",
      choices: [
        { choiceText: "Symmetric encryption uses two keys; asymmetric uses one", isCorrect: false, reasoning: "This is reversed. Symmetric uses one shared secret key. Asymmetric uses two mathematically linked keys: a public key and a private key." },
        { choiceText: "Symmetric encryption uses one shared key; asymmetric uses a key pair (public/private)", isCorrect: true, reasoning: "Symmetric encryption uses one secret key shared between parties. Asymmetric encryption uses a public key (shareable) and private key (secret) pair, enabling secure communication without prior key sharing." },
        { choiceText: "Asymmetric encryption is always faster than symmetric", isCorrect: false, reasoning: "Asymmetric encryption is significantly slower due to complex mathematical operations. Symmetric (e.g., AES) is much faster and is used for bulk data encryption." },
        { choiceText: "Symmetric encryption cannot be used for data at rest", isCorrect: false, reasoning: "Symmetric encryption (e.g., AES-256) is commonly used for data at rest, such as full-disk encryption. It is fast and efficient for encrypting large amounts of stored data." },
      ],
    },
    {
      questionText: "A company's PKI infrastructure uses digital certificates. What role does a Certificate Authority (CA) play?",
      questionType: "single" as const,
      explanation: "A Certificate Authority (CA) is a trusted entity that issues, signs, and revokes digital certificates. When a CA signs a certificate, it vouches that the public key in the certificate belongs to the entity named in the certificate, establishing trust in the PKI chain.",
      choices: [
        { choiceText: "Encrypts all data transmitted over the network", isCorrect: false, reasoning: "The CA does not encrypt data. Encryption is performed by the applications using the certificates. The CA only issues and validates certificates." },
        { choiceText: "Issues and signs digital certificates to verify identity", isCorrect: true, reasoning: "A CA acts as a trusted third party that issues digital certificates, signs them with its own private key, enabling relying parties to verify the certificate's authenticity by checking the CA's signature." },
        { choiceText: "Stores private keys on behalf of users", isCorrect: false, reasoning: "Private keys should never leave the owner's control. A CA issues certificates for public keys. The corresponding private key remains with the certificate holder." },
        { choiceText: "Monitors network traffic for unauthorized access", isCorrect: false, reasoning: "Network monitoring is handled by IDS/IPS systems, not a Certificate Authority. The CA's role is strictly limited to certificate issuance and validation." },
      ],
    },
    {
      questionText: "Which social engineering technique involves an attacker impersonating a trusted authority (e.g., IT support) to trick an employee into revealing sensitive information?",
      questionType: "single" as const,
      explanation: "Pretexting involves creating a fabricated scenario (pretext) to manipulate victims into revealing information or taking actions. The attacker impersonates a trusted authority figure like IT support, HR, or auditors to gain the victim's trust.",
      choices: [
        { choiceText: "Tailgating", isCorrect: false, reasoning: "Tailgating (or piggybacking) is a physical security attack where an attacker follows an authorized person through a secure door. It is not an impersonation attack for information gathering." },
        { choiceText: "Pretexting", isCorrect: true, reasoning: "Pretexting involves fabricating a scenario and impersonating a trusted person (IT support, vendor, auditor) to manipulate victims into disclosing information or granting access." },
        { choiceText: "Vishing", isCorrect: false, reasoning: "Vishing is voice phishing — using phone calls to trick victims. While it may involve impersonation, it specifically refers to phone-based social engineering, not the broader pretexting technique." },
        { choiceText: "Spear phishing", isCorrect: false, reasoning: "Spear phishing is a targeted phishing attack customized for a specific individual or organization, typically via email. It differs from pretexting's direct impersonation approach." },
      ],
    },
    {
      questionText: "What does a SIEM system primarily do?",
      questionType: "single" as const,
      explanation: "A Security Information and Event Management (SIEM) system collects, aggregates, and correlates log data from across the environment in real time. It identifies patterns indicative of security incidents, generates alerts, and provides a centralized platform for security monitoring and incident response.",
      choices: [
        { choiceText: "Blocks malicious traffic at the network perimeter", isCorrect: false, reasoning: "Firewalls and IPS block malicious traffic. SIEM does not actively block traffic — it collects and analyzes log data to detect and alert on security incidents." },
        { choiceText: "Aggregates and correlates security logs to detect threats", isCorrect: true, reasoning: "SIEM aggregates logs from firewalls, IDS/IPS, endpoints, and applications, then correlates events in real time to detect suspicious patterns and generate actionable security alerts." },
        { choiceText: "Scans systems for known vulnerabilities", isCorrect: false, reasoning: "Vulnerability scanning is performed by tools like Nessus or Qualys. SIEM focuses on real-time event correlation and incident detection, not vulnerability identification." },
        { choiceText: "Encrypts sensitive data stored in databases", isCorrect: false, reasoning: "Data encryption is handled by encryption tools and database features. SIEM is a security monitoring and analytics platform, not an encryption solution." },
      ],
    },
    {
      questionText: "Which access control model assigns permissions based on a user's role within an organization?",
      questionType: "single" as const,
      explanation: "Role-Based Access Control (RBAC) assigns permissions to roles (e.g., 'nurse', 'manager', 'admin') rather than directly to individuals. Users are assigned to roles, inheriting the permissions of those roles — simplifying administration in large organizations.",
      choices: [
        { choiceText: "Discretionary Access Control (DAC)", isCorrect: false, reasoning: "DAC allows resource owners to grant or restrict access at their discretion. The owner decides who can access their resources, not centralized role assignments." },
        { choiceText: "Mandatory Access Control (MAC)", isCorrect: false, reasoning: "MAC assigns sensitivity labels to data and clearance levels to users. The operating system enforces access based on these labels, regardless of user preferences — common in military systems." },
        { choiceText: "Role-Based Access Control (RBAC)", isCorrect: true, reasoning: "RBAC assigns permissions to organizational roles rather than individuals. Users are assigned roles (e.g., 'analyst', 'administrator'), and permissions flow from the role, making management scalable." },
        { choiceText: "Attribute-Based Access Control (ABAC)", isCorrect: false, reasoning: "ABAC makes access decisions based on attributes of users, resources, and environment (e.g., department, time of day, location). It is more granular than RBAC but more complex to manage." },
      ],
    },
    {
      questionText: "Which phase of the incident response lifecycle involves identifying the scope, impact, and root cause of a security incident?",
      questionType: "single" as const,
      explanation: "The Analysis phase (also called Identification or Assessment) involves determining the scope, impact, and root cause of an incident. Security teams examine logs, alerts, and indicators of compromise to understand what happened and what was affected.",
      choices: [
        { choiceText: "Preparation", isCorrect: false, reasoning: "Preparation involves establishing incident response plans, tools, and training before incidents occur. It does not involve analyzing active incidents." },
        { choiceText: "Analysis (Identification)", isCorrect: true, reasoning: "During Analysis/Identification, the team determines whether an event is a true incident, identifies its scope and affected systems, assesses impact, and investigates root cause." },
        { choiceText: "Containment", isCorrect: false, reasoning: "Containment focuses on limiting the spread and impact of an active incident (e.g., isolating infected systems). Root cause analysis happens during the Analysis phase." },
        { choiceText: "Post-Incident Activity (Lessons Learned)", isCorrect: false, reasoning: "Post-Incident Activity reviews what happened after the incident is resolved to improve future response. It is a retrospective phase, not the active analysis of an ongoing incident." },
      ],
    },
    {
      questionText: "Which hashing algorithm is currently recommended as cryptographically strong for digital signatures and integrity verification?",
      questionType: "single" as const,
      explanation: "SHA-256 (part of the SHA-2 family) is the current industry standard for cryptographic hashing in digital signatures and integrity verification. SHA-1 and MD5 are considered broken and vulnerable to collision attacks.",
      choices: [
        { choiceText: "MD5", isCorrect: false, reasoning: "MD5 is cryptographically broken. Collision attacks have been demonstrated, meaning two different inputs can produce the same hash. It should not be used for security purposes." },
        { choiceText: "SHA-1", isCorrect: false, reasoning: "SHA-1 has been officially deprecated. Google demonstrated a practical collision attack (SHAttered) in 2017. It is no longer considered secure for digital signatures." },
        { choiceText: "SHA-256", isCorrect: true, reasoning: "SHA-256 is part of the SHA-2 family and remains cryptographically strong with no known practical collision attacks. It is widely used in TLS, code signing, blockchain, and certificate hashing." },
        { choiceText: "DES", isCorrect: false, reasoning: "DES (Data Encryption Standard) is a symmetric encryption algorithm, not a hashing algorithm. It is also considered obsolete and insecure due to its 56-bit key size." },
      ],
    },
    {
      questionText: "What is the purpose of a honeypot in a security architecture?",
      questionType: "single" as const,
      explanation: "A honeypot is a decoy system designed to attract attackers. When attackers probe or attack the honeypot, security teams can observe their tactics, techniques, and procedures (TTPs) without risk to real systems, and can use the intelligence to improve defenses.",
      choices: [
        { choiceText: "To encrypt sensitive data at rest", isCorrect: false, reasoning: "Encryption tools protect data at rest. A honeypot is a deception technology, not an encryption mechanism." },
        { choiceText: "To attract and detect attackers using a decoy system", isCorrect: true, reasoning: "A honeypot mimics a real system to lure attackers. Any access is suspicious by definition, providing early warning of attacks and intelligence on attacker TTPs." },
        { choiceText: "To filter malicious web traffic", isCorrect: false, reasoning: "Web traffic filtering is done by WAFs and proxies. A honeypot does not filter traffic — it intentionally allows attackers to interact with a fake target." },
        { choiceText: "To provide backup internet connectivity", isCorrect: false, reasoning: "Honeypots have nothing to do with internet connectivity. They are deception systems for security monitoring and threat intelligence." },
      ],
    },
    {
      questionText: "Which wireless security protocol is currently recommended as the most secure for enterprise Wi-Fi networks?",
      questionType: "single" as const,
      explanation: "WPA3 is the latest Wi-Fi security standard, released in 2018. It addresses WPA2's vulnerabilities including the KRACK attack, introduces Simultaneous Authentication of Equals (SAE) replacing PSK, and provides forward secrecy, making it the recommended choice for enterprise networks.",
      choices: [
        { choiceText: "WEP (Wired Equivalent Privacy)", isCorrect: false, reasoning: "WEP is severely broken and can be cracked in minutes using freely available tools. It should never be used in any modern network." },
        { choiceText: "WPA (Wi-Fi Protected Access)", isCorrect: false, reasoning: "WPA was an interim replacement for WEP with improved encryption via TKIP, but it still has vulnerabilities. WPA2 and WPA3 supersede it." },
        { choiceText: "WPA3", isCorrect: true, reasoning: "WPA3 is the current recommended standard, offering SAE (replacing PSK) to resist offline dictionary attacks, 192-bit security for enterprise mode, and perfect forward secrecy." },
        { choiceText: "WPA2-Personal", isCorrect: false, reasoning: "WPA2 with AES/CCMP is acceptable but has known vulnerabilities (KRACK attack). WPA3 addresses these weaknesses and is the recommended upgrade." },
      ],
    },
    {
      questionText: "A company wants to implement Zero Trust security. Which core principle does Zero Trust rely on?",
      questionType: "single" as const,
      explanation: "Zero Trust operates on the principle of 'never trust, always verify' — no user, device, or network segment is inherently trusted, even inside the corporate network perimeter. Every access request must be authenticated, authorized, and continuously validated.",
      choices: [
        { choiceText: "Trust all internal network traffic by default", isCorrect: false, reasoning: "This is the traditional perimeter-based model that Zero Trust explicitly rejects. Zero Trust assumes internal networks can be compromised and verifies all traffic regardless of origin." },
        { choiceText: "Never trust, always verify — authenticate and authorize every request", isCorrect: true, reasoning: "Zero Trust's core principle is to verify every user, device, and connection, even within the corporate network. Micro-segmentation, identity verification, and least-privilege access are key tenets." },
        { choiceText: "Allow all traffic from known IP addresses", isCorrect: false, reasoning: "IP-based trust is a legacy approach. IP addresses can be spoofed, and Zero Trust requires identity-based authentication, not network location-based trust." },
        { choiceText: "Encrypt only data crossing the network perimeter", isCorrect: false, reasoning: "Zero Trust requires encryption everywhere (east-west and north-south traffic), not just at the perimeter. The perimeter model is what Zero Trust is designed to replace." },
      ],
    },
    {
      questionText: "What is the primary purpose of vulnerability scanning vs. penetration testing?",
      questionType: "single" as const,
      explanation: "Vulnerability scanning automatically identifies known vulnerabilities using tools (like Nessus or OpenVAS) but does not exploit them. Penetration testing goes further — ethical hackers actively attempt to exploit vulnerabilities to assess the real-world impact and depth of a breach.",
      choices: [
        { choiceText: "Vulnerability scanning exploits vulnerabilities; penetration testing only identifies them", isCorrect: false, reasoning: "This is reversed. Vulnerability scanners identify weaknesses without exploiting them. Penetration testers actively exploit vulnerabilities to assess real-world risk." },
        { choiceText: "Vulnerability scanning identifies known weaknesses; penetration testing actively exploits them", isCorrect: true, reasoning: "Vulnerability scanning uses automated tools to find known CVEs and misconfigurations. Penetration testing involves skilled professionals manually exploiting vulnerabilities to demonstrate actual business risk." },
        { choiceText: "Both vulnerability scanning and penetration testing actively exploit systems", isCorrect: false, reasoning: "Vulnerability scanning does not exploit systems — it only identifies potential weaknesses. Only penetration testing involves active exploitation." },
        { choiceText: "Penetration testing is automated; vulnerability scanning requires manual effort", isCorrect: false, reasoning: "Vulnerability scanning is typically automated using tools. Penetration testing often involves more manual, creative exploitation techniques performed by skilled security professionals." },
      ],
    },
    {
      questionText: "Which disaster recovery metric defines the maximum acceptable amount of data loss measured in time?",
      questionType: "single" as const,
      explanation: "Recovery Point Objective (RPO) defines the maximum acceptable period of data loss. If RPO is 4 hours, the organization can tolerate losing up to 4 hours of data in a disaster. It determines how frequently backups must be taken.",
      choices: [
        { choiceText: "Recovery Time Objective (RTO)", isCorrect: false, reasoning: "RTO is the maximum acceptable downtime — how long the system can be unavailable before the business is severely impacted. It is time-to-recovery, not data loss tolerance." },
        { choiceText: "Recovery Point Objective (RPO)", isCorrect: true, reasoning: "RPO defines the maximum tolerable period of data loss. An RPO of 1 hour means backups must occur at least every hour to ensure no more than 1 hour of data can be lost." },
        { choiceText: "Mean Time Between Failures (MTBF)", isCorrect: false, reasoning: "MTBF is the average time between system failures, used for reliability planning. It measures component reliability, not data loss tolerance in disaster scenarios." },
        { choiceText: "Mean Time to Repair (MTTR)", isCorrect: false, reasoning: "MTTR is the average time to repair a failed system. It is a maintenance metric, not a disaster recovery data loss metric." },
      ],
    },
    {
      questionText: "Which protocol is used to federate identity between an enterprise Identity Provider (IdP) and cloud applications for Single Sign-On (SSO)?",
      questionType: "single" as const,
      explanation: "SAML 2.0 (Security Assertion Markup Language) is the primary protocol for federated SSO between enterprise Identity Providers (like Active Directory Federation Services) and cloud applications. It uses XML-based assertions to pass authentication and authorization data.",
      choices: [
        { choiceText: "OAuth 2.0", isCorrect: false, reasoning: "OAuth 2.0 is an authorization framework, not an authentication protocol. While it enables delegated access (e.g., 'Sign in with Google'), it is not the primary enterprise SSO federation protocol." },
        { choiceText: "SAML 2.0", isCorrect: true, reasoning: "SAML 2.0 is the dominant enterprise SSO protocol. It allows an IdP (e.g., Active Directory FS) to assert a user's identity to service providers (SaaS applications), enabling SSO across organizational boundaries." },
        { choiceText: "LDAP", isCorrect: false, reasoning: "LDAP is a directory access protocol for querying user directories. While used internally for authentication, it is not an SSO federation protocol for cloud applications." },
        { choiceText: "Kerberos", isCorrect: false, reasoning: "Kerberos is a ticket-based authentication protocol used internally within Windows Active Directory environments. It does not work across organizational boundaries for cloud application SSO." },
      ],
    },
    {
      questionText: "A security analyst discovers that an attacker has been using compromised credentials to access systems. Which security control would have best prevented this?",
      questionType: "multi" as const,
      explanation: "Implementing Multi-Factor Authentication (MFA) prevents stolen credentials alone from granting access by requiring a second factor. Privileged Access Management (PAM) limits the scope of what compromised credentials can access. Both controls together significantly reduce credential-based attack risk.",
      choices: [
        { choiceText: "Multi-Factor Authentication (MFA)", isCorrect: true, reasoning: "MFA requires attackers to have both the password and a second factor (OTP, hardware token, biometric). Stolen credentials alone are insufficient to gain access." },
        { choiceText: "Privileged Access Management (PAM)", isCorrect: true, reasoning: "PAM enforces least-privilege access, requires justification for privileged actions, records sessions, and limits what compromised accounts can do, reducing blast radius of credential theft." },
        { choiceText: "Full disk encryption", isCorrect: false, reasoning: "Disk encryption protects data at rest if a device is stolen. It does not prevent an attacker from using valid credentials to authenticate over a network." },
        { choiceText: "Content Delivery Network (CDN)", isCorrect: false, reasoning: "A CDN distributes content for performance and availability. It has no direct role in preventing credential-based attacks." },
        { choiceText: "Network segmentation", isCorrect: false, reasoning: "While network segmentation limits lateral movement after a breach, it does not directly prevent credential-based initial access. MFA directly addresses the compromised credentials threat." },
      ],
    },
    {
      questionText: "What is the primary goal of defense in depth?",
      questionType: "single" as const,
      explanation: "Defense in depth is a security strategy that layers multiple controls (physical, technical, and administrative) so that if one control fails, others are still in place to detect or stop an attack. No single control is assumed to be perfect.",
      choices: [
        { choiceText: "To rely on a single, very strong security control", isCorrect: false, reasoning: "Relying on a single control is the opposite of defense in depth. If that one control fails, there is nothing else to stop the attacker." },
        { choiceText: "To layer multiple security controls so failure of one does not cause complete compromise", isCorrect: true, reasoning: "Defense in depth layers controls — firewalls, IDS, endpoint protection, encryption, physical security — so attackers must defeat multiple independent controls. Each layer buys time and increases detection opportunities." },
        { choiceText: "To encrypt all data at multiple points in transit", isCorrect: false, reasoning: "Multi-point encryption is one component of defense in depth, but the concept is much broader, encompassing physical, technical, and administrative controls across all domains." },
        { choiceText: "To minimize the number of security tools to reduce complexity", isCorrect: false, reasoning: "Defense in depth intentionally uses multiple overlapping controls. While complexity should be managed, the goal is layered protection, not minimizing the number of controls." },
      ],
    },
    {
      questionText: "An organization wants to detect unauthorized changes to critical files on servers. Which security control should be implemented?",
      questionType: "single" as const,
      explanation: "File Integrity Monitoring (FIM) tracks changes to critical files and system configurations by monitoring file hashes, permissions, and attributes. When a change is detected, it triggers an alert, enabling detection of unauthorized modifications or malware installation.",
      choices: [
        { choiceText: "Data Loss Prevention (DLP)", isCorrect: false, reasoning: "DLP prevents sensitive data from leaving the organization (via email, USB, web upload). It monitors data exfiltration, not file system changes on servers." },
        { choiceText: "File Integrity Monitoring (FIM)", isCorrect: true, reasoning: "FIM solutions (like Tripwire or OSSEC) create cryptographic hashes of critical files. When a file changes, the hash changes, triggering an alert for investigation of potential unauthorized modification." },
        { choiceText: "Next-Generation Firewall (NGFW)", isCorrect: false, reasoning: "An NGFW filters network traffic and can block known malicious connections. It does not monitor for file system changes on individual servers." },
        { choiceText: "Web Application Firewall (WAF)", isCorrect: false, reasoning: "A WAF protects web applications from HTTP-based attacks. It does not monitor for file changes on the underlying server operating system." },
      ],
    },
    {
      questionText: "Which of the following correctly describes the difference between a virus and a worm?",
      questionType: "single" as const,
      explanation: "A virus requires a host file and human action (running the infected file) to spread. A worm self-replicates and spreads automatically across networks without requiring a host file or human interaction, making worms often more destructive in network environments.",
      choices: [
        { choiceText: "A virus self-replicates over networks; a worm requires a host file", isCorrect: false, reasoning: "This is reversed. Viruses attach to host files and require human action to spread. Worms self-replicate and spread across networks autonomously without needing a host file." },
        { choiceText: "A virus requires a host file and human action; a worm self-replicates without a host", isCorrect: true, reasoning: "Viruses infect executable files and spread when the user runs the infected file. Worms are self-contained programs that exploit network vulnerabilities to replicate automatically without any user interaction." },
        { choiceText: "A virus and worm are functionally identical", isCorrect: false, reasoning: "They differ significantly in propagation mechanism. The key distinction is whether a host file is required (virus) and whether human action is needed to spread (virus yes, worm no)." },
        { choiceText: "A worm requires administrator credentials to spread", isCorrect: false, reasoning: "Worms exploit software vulnerabilities to spread automatically — they do not necessarily require credentials. Many historic worms (Morris, Blaster, WannaCry) spread without requiring authentication." },
      ],
    },
    {
      questionText: "A company's security policy requires that employees access cloud resources based on their job function, department, and time of day. Which access control model best supports these dynamic, attribute-based requirements?",
      questionType: "single" as const,
      explanation: "Attribute-Based Access Control (ABAC) makes access decisions based on multiple attributes of the user (department, clearance), resource (classification, type), and environment (time, location). It is more granular and flexible than RBAC for complex, context-aware policies.",
      choices: [
        { choiceText: "Discretionary Access Control (DAC)", isCorrect: false, reasoning: "DAC grants resource owners control over access. It does not support dynamic policy enforcement based on department, time of day, or other contextual attributes." },
        { choiceText: "Role-Based Access Control (RBAC)", isCorrect: false, reasoning: "RBAC assigns permissions to roles. While useful, it does not natively support dynamic, context-aware policies like time of day or environmental conditions without complex role proliferation." },
        { choiceText: "Attribute-Based Access Control (ABAC)", isCorrect: true, reasoning: "ABAC evaluates policies based on user attributes (department, job title), resource attributes (sensitivity), and environmental attributes (time, IP range), supporting complex dynamic access control requirements." },
        { choiceText: "Mandatory Access Control (MAC)", isCorrect: false, reasoning: "MAC uses fixed sensitivity labels assigned by administrators. It does not support flexible, multi-attribute dynamic policies based on department and time of day." },
      ],
    },
  ];

  for (const q of questions) {
    const [inserted] = await db.insert(questionsTable).values({
      certificationId: certId,
      questionText: q.questionText,
      questionType: q.questionType,
      explanation: q.explanation,
    }).returning();
    await db.insert(answerChoicesTable).values(
      q.choices.map(c => ({ ...c, questionId: inserted.id }))
    );
  }
}
