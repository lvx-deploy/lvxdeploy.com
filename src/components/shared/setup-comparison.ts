export const setupTasks = [
  {
    task: "AWS infrastructure",
    tools: "Define resources in Terraform, Pulumi or CloudFormation.",
    minHours: 1,
    maxHours: 2,
    outcome:
      "Sets up IAM roles, a VPC, subnets, a load balancer and GPU instances.",
  },
  {
    task: "Model staging",
    tools: "Pin a revision and script downloads from Hugging Face to S3.",
    minHours: 0.5,
    maxHours: 1,
    outcome: "Pins the model revision and can stage weights in S3 for reuse.",
  },
  {
    task: "Instance setup",
    tools: "Install the runtime and auth proxy with Ansible or shell scripts.",
    minHours: 0.5,
    maxHours: 1,
    outcome:
      "Pulls vLLM through an ECR cache and packages it with the model and lvx-auth.",
  },
  {
    task: "Image build",
    tools: "Build an AMI with Packer and script a GPU health check.",
    minHours: 1,
    maxHours: 2.5,
    outcome:
      "Starts vLLM on the GPU worker and checks its health before saving the AMI.",
  },
  {
    task: "API key provisioning",
    tools: "Connect an API gateway to a secret store and issue client keys.",
    minHours: 0.5,
    maxHours: 1.5,
    outcome:
      "Creates endpoint-specific keys, stores tokens in AWS Secrets Manager and validates requests with lvx-auth.",
  },
  {
    task: "Deployment planning",
    tools: "Add quota checks and dependency ordering to your CI workflow.",
    minHours: 1,
    maxHours: 2,
    outcome:
      "Previews changes in dependency order, checks regional vCPU quotas when available and waits for the image before launching the service.",
  },
  {
    task: "Detach and resume",
    tools: "Save job state and write recovery logic for interrupted runs.",
    minHours: 1,
    maxHours: 3,
    outcome:
      "Saves progress so you can disconnect and resume watching a build or deployment.",
  },
  {
    task: "Cleanup",
    tools: "Order resource deletion and script cleanup of build artifacts.",
    minHours: 0.5,
    maxHours: 1,
    outcome: "Plans teardown and removes resources in dependency order.",
  },
];

const minHours = setupTasks.reduce((sum, task) => sum + task.minHours, 0);
const maxHours = setupTasks.reduce((sum, task) => sum + task.maxHours, 0);
export const buildTime = `${minHours}–${maxHours} hours`;
export const setupTime = "15–30 minutes";
