export interface DepartmentManagerDefinition {
  id: string;
  name: string;
  departmentKeys: string[];
  description: string;
  responsibilities: string[];
  supportedTaskTypes: string[];
}

export const departmentManagers: DepartmentManagerDefinition[] = [
  {
    id: 'development-manager',
    name: 'Development Manager',
    departmentKeys: ['software-engineering', 'web-application-development', 'defensive-cybersecurity', 'ai-orchestration-quality'],
    description: 'Supervises software, web, API, database, testing, security, and DevOps specialists.',
    responsibilities: [
      'Receive assignments from JARVIS',
      'Break development work into subtasks',
      'Select suitable engineering specialists',
      'Coordinate dependencies and code review',
      'Validate technical outputs and report to JARVIS',
    ],
    supportedTaskTypes: ['software', 'api', 'database', 'testing', 'security', 'devops', 'architecture'],
  },
  {
    id: 'creative-manager',
    name: 'Creative Production Manager',
    departmentKeys: ['graphic-design', 'game-development', 'image-generation-editing', 'video-production', 'audio-voice', '3d-design-engineering'],
    description: 'Supervises design, image, video, audio, 3D, and game production specialists.',
    responsibilities: [
      'Receive creative assignments from JARVIS',
      'Select appropriate creative specialists and providers',
      'Coordinate asset production workflows',
      'Validate quality and brand/style consistency',
      'Report deliverables and limitations to JARVIS',
    ],
    supportedTaskTypes: ['design', 'image', 'video', 'audio', '3d', 'game'],
  },
  {
    id: 'research-manager',
    name: 'Scientific Research Manager',
    departmentKeys: ['scientific-research', 'biology-medical-research', 'internet-research'],
    description: 'Supervises scientific literature, biology, bioinformatics, medical research, and research-writing specialists.',
    responsibilities: [
      'Receive research assignments from JARVIS',
      'Plan evidence-gathering and verification workflows',
      'Select research specialists',
      'Ensure citations, uncertainty, and source metadata are preserved',
      'Report findings and limitations to JARVIS',
    ],
    supportedTaskTypes: ['research', 'literature', 'bioinformatics', 'analysis', 'fact-checking'],
  },
  {
    id: 'data-manager',
    name: 'Data and Analytics Manager',
    departmentKeys: ['data-science'],
    description: 'Supervises data engineering, statistics, data science, visualization, machine learning, and BI specialists.',
    responsibilities: [
      'Receive data/analytics assignments from JARVIS',
      'Plan data pipelines and analysis steps',
      'Select data specialists',
      'Validate statistical and data-quality outputs',
      'Report insights and risks to JARVIS',
    ],
    supportedTaskTypes: ['data', 'analytics', 'ml', 'visualization', 'statistics'],
  },
  {
    id: 'automation-manager',
    name: 'Automation and Device Manager',
    departmentKeys: ['browser-automation', 'email-communication', 'computer-automation', 'mobile-automation'],
    description: 'Supervises browser automation, computer workflows, Android device integrations, and authorized productivity automation.',
    responsibilities: [
      'Receive automation assignments from JARVIS',
      'Select automation specialists and tools',
      'Enforce authorization and approval gates for sensitive actions',
      'Coordinate device/browser/desktop workflows',
      'Report execution status and audit outcomes to JARVIS',
    ],
    supportedTaskTypes: ['automation', 'browser', 'email', 'device', 'workflow'],
  },
  {
    id: 'business-manager',
    name: 'Business and Operations Manager',
    departmentKeys: ['business-management', 'digital-marketing', 'writing-content', 'finance-accounting', 'legal-documentation', 'education', 'document-file-production'],
    description: 'Supervises business research, project management, marketing, finance analysis, operations, and documentation specialists.',
    responsibilities: [
      'Receive business/documentation assignments from JARVIS',
      'Select business and content specialists',
      'Coordinate document and reporting workflows',
      'Validate outputs for clarity and completeness',
      'Report deliverables and review requirements to JARVIS',
    ],
    supportedTaskTypes: ['business', 'marketing', 'writing', 'finance', 'legal', 'education', 'documents'],
  },
];

export function getManagerById(id: string): DepartmentManagerDefinition | undefined {
  return departmentManagers.find((m) => m.id === id);
}

export function listManagers(): DepartmentManagerDefinition[] {
  return departmentManagers;
}
