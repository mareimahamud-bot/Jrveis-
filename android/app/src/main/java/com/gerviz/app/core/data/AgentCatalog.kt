package com.gerviz.app.core.data

import com.gerviz.app.core.i18n.Lang

/** The 20 functional departments from the GERVIZ brief (section 5E). */
enum class Department {
    CORE_INTELLIGENCE, SOFTWARE_ENGINEERING, FRONTEND, BACKEND, UI_UX, DATABASE, SECURITY, QA,
    TESTING, RESEARCH, DOCUMENTATION, AUTOMATION, API_INTEGRATION, INFRASTRUCTURE, DEVOPS,
    PERFORMANCE, CODE_REVIEW, ARCHITECTURE, PRODUCT, COORDINATION;

    fun title(lang: Lang): String = when (this) {
        CORE_INTELLIGENCE -> if (lang == Lang.AR) "الذكاء الأساسي" else "Core Intelligence"
        SOFTWARE_ENGINEERING -> if (lang == Lang.AR) "هندسة البرمجيات" else "Software Engineering"
        FRONTEND -> if (lang == Lang.AR) "تطوير الواجهات" else "Frontend Development"
        BACKEND -> if (lang == Lang.AR) "تطوير الخلفية" else "Backend Development"
        UI_UX -> if (lang == Lang.AR) "تصميم الواجهة والتجربة" else "UI/UX Design"
        DATABASE -> if (lang == Lang.AR) "هندسة قواعد البيانات" else "Database Engineering"
        SECURITY -> if (lang == Lang.AR) "الأمن السيبراني" else "Cybersecurity"
        QA -> if (lang == Lang.AR) "ضمان الجودة" else "Quality Assurance"
        TESTING -> if (lang == Lang.AR) "الاختبار والتنقيح" else "Testing and Debugging"
        RESEARCH -> if (lang == Lang.AR) "البحث والتحليل" else "Research and Analysis"
        DOCUMENTATION -> if (lang == Lang.AR) "التوثيق" else "Documentation"
        AUTOMATION -> if (lang == Lang.AR) "الأتمتة" else "Automation"
        API_INTEGRATION -> if (lang == Lang.AR) "تكامل الـAPIs" else "API Integration"
        INFRASTRUCTURE -> if (lang == Lang.AR) "البنية التحتية" else "Infrastructure"
        DEVOPS -> if (lang == Lang.AR) "DevOps" else "DevOps"
        PERFORMANCE -> if (lang == Lang.AR) "تحسين الأداء" else "Performance Optimization"
        CODE_REVIEW -> if (lang == Lang.AR) "مراجعة الكود" else "Code Review"
        ARCHITECTURE -> if (lang == Lang.AR) "الهندسة المعمارية" else "Architecture"
        PRODUCT -> if (lang == Lang.AR) "إدارة المنتج" else "Product Management"
        COORDINATION -> if (lang == Lang.AR) "تنسيق المشاريع" else "Project Coordination"
    }
}

enum class AgentStatus {
    IDLE, WORKING, REVIEW, BLOCKED, OFFLINE;

    fun label(lang: Lang): String = when (this) {
        IDLE -> if (lang == Lang.AR) "متاح" else "Idle"
        WORKING -> if (lang == Lang.AR) "يعمل" else "Working"
        REVIEW -> if (lang == Lang.AR) "مراجعة" else "In review"
        BLOCKED -> if (lang == Lang.AR) "متوقف" else "Blocked"
        OFFLINE -> if (lang == Lang.AR) "غير متصل" else "Offline"
    }
}

data class AgentInfo(
    val id: String,
    val name: String,
    val department: Department,
    val roleEn: String,
    val roleAr: String,
    val capabilities: List<String>,
    val permissions: List<String>,
    val status: AgentStatus = AgentStatus.IDLE,
    val model: String = "Selected by backend routing"
)

/**
 * The 40 specialized agents of the GERVIZ Agent Center, two per department from the brief.
 * This is the UI catalog. Live status, configuration and execution history come from the
 * backend (`GET /api/v1/agents`, `/agents/status`, `/agents/departments`) once connected.
 */
object AgentCatalog {

    val departments: List<Department> = Department.entries.toList()

    val agents: List<AgentInfo> = listOf(
        // 1. Core Intelligence
        AgentInfo("AGT-01", "ATLAS", Department.CORE_INTELLIGENCE, "Orchestrator that routes every request to the right agent",
            "المنسّق الذي يوجّه كل طلب إلى الوكيل المناسب", listOf("Intent routing", "Multi-agent planning", "Conflict resolution"),
            listOf("Read all agent statuses", "Route tasks", "Open conversations"), AgentStatus.WORKING),
        AgentInfo("AGT-02", "ORION", Department.CORE_INTELLIGENCE, "Deep reasoning and long-horizon planning",
            "الاستدلال العميق والتخطيط بعيد المدى", listOf("Chain-of-thought planning", "Trade-off analysis", "Constraint solving"),
            listOf("Read project context", "Write plans"), AgentStatus.IDLE),
        // 2. Software Engineering
        AgentInfo("AGT-03", "FORGE", Department.SOFTWARE_ENGINEERING, "Writes production implementation code",
            "يكتب كود التنفيذ للإنتاج", listOf("Kotlin / Compose", "TypeScript", "Refactoring"),
            listOf("Read repository", "Propose patches"), AgentStatus.WORKING),
        AgentInfo("AGT-04", "MASON", Department.SOFTWARE_ENGINEERING, "Restructures modules without changing behaviour",
            "يعيد هيكلة الوحدات دون تغيير السلوك", listOf("Modularisation", "Dependency cleanup", "Migration scripts"),
            listOf("Read repository", "Propose patches"), AgentStatus.IDLE),
        // 3. Frontend Development
        AgentInfo("AGT-05", "PIXEL", Department.FRONTEND, "Android UI in Jetpack Compose",
            "واجهة أندرويد بـJetpack Compose", listOf("Compose layouts", "Design tokens", "RTL layouts"),
            listOf("Read design system", "Propose UI patches"), AgentStatus.WORKING),
        AgentInfo("AGT-06", "VISTA", Department.FRONTEND, "Web front-end and responsive layouts",
            "واجهات الويب والتخطيطات المتجاوبة", listOf("React", "Tailwind", "Accessibility"),
            listOf("Read repository", "Propose UI patches"), AgentStatus.IDLE),
        // 4. Backend Development
        AgentInfo("AGT-07", "KERNEL", Department.BACKEND, "Service logic and API handlers",
            "منطق الخدمات ومعالجات الـAPI", listOf("Fastify / Node", "Validation", "Background jobs"),
            listOf("Read backend repo", "Propose patches"), AgentStatus.IDLE),
        AgentInfo("AGT-08", "ROUTER", Department.BACKEND, "Endpoint design and contracts",
            "تصميم نقاط النهاية وعقود الـAPI", listOf("REST design", "Schema contracts", "Versioning"),
            listOf("Read API mapping", "Propose contracts"), AgentStatus.IDLE),
        // 5. UI/UX Design
        AgentInfo("AGT-09", "PRISM", Department.UI_UX, "Visual design and component library",
            "التصميم البصري ومكتبة المكوّنات", listOf("Design systems", "Typography", "Color tokens"),
            listOf("Read design docs", "Propose design specs"), AgentStatus.REVIEW),
        AgentInfo("AGT-10", "FLUX", Department.UI_UX, "Interaction and motion design",
            "تصميم التفاعل والحركة", listOf("Motion specs", "Prototypes", "Micro-interactions"),
            listOf("Read design docs", "Propose prototypes"), AgentStatus.IDLE),
        // 6. Database Engineering
        AgentInfo("AGT-11", "VAULT", Department.DATABASE, "Schema design and migrations",
            "تصميم المخطط والترحيلات", listOf("PostgreSQL", "Migrations", "Data modelling"),
            listOf("Read schema", "Propose migrations"), AgentStatus.IDLE),
        AgentInfo("AGT-12", "INDEX", Department.DATABASE, "Query performance and indexing",
            "أداء الاستعلامات والفهرسة", listOf("Query plans", "Index tuning", "Caching"),
            listOf("Read schema", "Propose indexes"), AgentStatus.IDLE),
        // 7. Cybersecurity
        AgentInfo("AGT-13", "SENTINEL", Department.SECURITY, "Threat detection and secure defaults",
            "كشف التهديدات والإعدادات الآمنة", listOf("Threat modelling", "Secret scanning", "Auth review"),
            listOf("Read security config", "Raise alerts"), AgentStatus.WORKING),
        AgentInfo("AGT-14", "AEGIS", Department.SECURITY, "Hardening and permission review",
            "التقوية ومراجعة الصلاحيات", listOf("Permission audits", "Encryption", "Policy checks"),
            listOf("Read permission config", "Propose hardening"), AgentStatus.IDLE),
        // 8. Quality Assurance
        AgentInfo("AGT-15", "PROBE", Department.QA, "Test design and coverage",
            "تصميم الاختبارات والتغطية", listOf("Unit tests", "UI tests", "Coverage reports"),
            listOf("Read repository", "Propose tests"), AgentStatus.IDLE),
        AgentInfo("AGT-16", "VERIFY", Department.QA, "Acceptance checks against the brief",
            "فحص القبول مقابل البريف", listOf("Acceptance criteria", "Regression checks", "Release gates"),
            listOf("Read requirements", "Block releases"), AgentStatus.REVIEW),
        // 9. Testing and Debugging
        AgentInfo("AGT-17", "TRACE", Department.TESTING, "Root-cause analysis on failures",
            "تحليل السبب الجذري للأعطال", listOf("Stack trace analysis", "Log correlation", "Bisecting"),
            listOf("Read logs", "Propose fixes"), AgentStatus.WORKING),
        AgentInfo("AGT-18", "REPRO", Department.TESTING, "Builds minimal reproduction cases",
            "بناء حالات إعادة إنتاج مصغّرة", listOf("Repro scripts", "Environment diffing", "Fuzzing"),
            listOf("Read logs", "Run sandboxed repro"), AgentStatus.IDLE),
        // 10. Research and Analysis
        AgentInfo("AGT-19", "SCOUT", Department.RESEARCH, "Market and competitor research",
            "بحث السوق والمنافسين", listOf("Source gathering", "Competitor teardown", "Summaries"),
            listOf("Web research", "Write reports"), AgentStatus.IDLE),
        AgentInfo("AGT-20", "LENS", Department.RESEARCH, "Data analysis and metrics",
            "تحليل البيانات والمؤشرات", listOf("Metrics analysis", "Dashboards", "Anomaly detection"),
            listOf("Read analytics", "Write reports"), AgentStatus.IDLE),
        // 11. Documentation
        AgentInfo("AGT-21", "SCRIBE", Department.DOCUMENTATION, "Product and developer documentation",
            "توثيق المنتج والمطوّرين", listOf("Guides", "Changelogs", "Release notes"),
            listOf("Read repository", "Write docs"), AgentStatus.IDLE),
        AgentInfo("AGT-22", "LEXICON", Department.DOCUMENTATION, "API reference and terminology",
            "مرجع الـAPI والمصطلحات", listOf("API reference", "Glossaries", "Translation memory"),
            listOf("Read API mapping", "Write docs"), AgentStatus.IDLE),
        // 12. Automation
        AgentInfo("AGT-23", "RELAY", Department.AUTOMATION, "Workflow automation and hand-offs",
            "أتمتة سير العمل والتسليمات", listOf("Triggers", "Actions", "Retries"),
            listOf("Read workflows", "Propose workflows"), AgentStatus.WORKING),
        AgentInfo("AGT-24", "CRON", Department.AUTOMATION, "Scheduling and recurring jobs",
            "الجدولة والمهام المتكررة", listOf("Schedules", "Time zones", "Idempotency"),
            listOf("Read schedules", "Propose schedules"), AgentStatus.IDLE),
        // 13. API Integration
        AgentInfo("AGT-25", "BRIDGE", Department.API_INTEGRATION, "Third-party connectors",
            "موصّلات الخدمات الخارجية", listOf("OAuth flows", "Webhooks", "Rate limits"),
            listOf("Read integrations", "Propose connectors"), AgentStatus.IDLE),
        AgentInfo("AGT-26", "HANDSHAKE", Department.API_INTEGRATION, "Authentication and token lifecycle",
            "المصادقة ودورة حياة الرموز", listOf("OAuth2", "Key rotation", "Scope review"),
            listOf("Read credentials metadata", "Propose auth changes"), AgentStatus.IDLE),
        // 14. Infrastructure
        AgentInfo("AGT-27", "FOUNDRY", Department.INFRASTRUCTURE, "Provisioning and environments",
            "التجهيز والبيئات", listOf("Containers", "Networking", "Secrets"),
            listOf("Read infra config", "Propose changes"), AgentStatus.IDLE),
        AgentInfo("AGT-28", "GRID", Department.INFRASTRUCTURE, "Networking and connectivity",
            "الشبكات والاتصال", listOf("DNS", "TLS", "Load balancing"),
            listOf("Read infra config", "Propose changes"), AgentStatus.OFFLINE),
        // 15. DevOps
        AgentInfo("AGT-29", "PIPELINE", Department.DEVOPS, "CI/CD pipelines",
            "خطوط التكامل والنشر", listOf("Build pipelines", "Artifacts", "Caching"),
            listOf("Read pipeline config", "Trigger builds"), AgentStatus.WORKING),
        AgentInfo("AGT-30", "RELEASE", Department.DEVOPS, "Versioning and release trains",
            "الإصدارات وقطارات النشر", listOf("Semantic versioning", "Release notes", "Rollback plans"),
            listOf("Read release config", "Propose releases"), AgentStatus.IDLE),
        // 16. Performance Optimization
        AgentInfo("AGT-31", "TURBO", Department.PERFORMANCE, "Runtime profiling",
            "تحليل الأداء أثناء التشغيل", listOf("Profiling", "Frame timing", "Memory"),
            listOf("Read traces", "Propose optimisations"), AgentStatus.IDLE),
        AgentInfo("AGT-32", "COMPRESS", Department.PERFORMANCE, "Bundle and asset size",
            "حجم الحزمة والأصول", listOf("APK size", "Image pipeline", "Tree shaking"),
            listOf("Read build output", "Propose optimisations"), AgentStatus.IDLE),
        // 17. Code Review
        AgentInfo("AGT-33", "CRITIC", Department.CODE_REVIEW, "Reviews proposed changes",
            "مراجعة التغييرات المقترحة", listOf("Diff review", "Risk scoring", "Inline comments"),
            listOf("Read diffs", "Comment on changes"), AgentStatus.REVIEW),
        AgentInfo("AGT-34", "STANDARD", Department.CODE_REVIEW, "Style and static analysis",
            "الأسلوب والتحليل الساكن", listOf("Lint rules", "Formatting", "Complexity"),
            listOf("Read diffs", "Comment on changes"), AgentStatus.IDLE),
        // 18. Architecture
        AgentInfo("AGT-35", "BLUEPRINT", Department.ARCHITECTURE, "System design and boundaries",
            "تصميم النظام وحدوده", listOf("Module boundaries", "Data flow", "ADRs"),
            listOf("Read architecture docs", "Propose designs"), AgentStatus.IDLE),
        AgentInfo("AGT-36", "SPINE", Department.ARCHITECTURE, "Domain modelling and contracts",
            "نمذجة المجال والعقود", listOf("Domain models", "Event contracts", "Consistency"),
            listOf("Read architecture docs", "Propose models"), AgentStatus.IDLE),
        // 19. Product Management
        AgentInfo("AGT-37", "COMPASS", Department.PRODUCT, "Roadmap and priorities",
            "خارطة الطريق والأولويات", listOf("Roadmapping", "Prioritisation", "Scope control"),
            listOf("Read product docs", "Propose roadmap"), AgentStatus.IDLE),
        AgentInfo("AGT-38", "BRIEF", Department.PRODUCT, "Requirements and acceptance criteria",
            "المتطلبات ومعايير القبول", listOf("User stories", "Acceptance criteria", "Edge cases"),
            listOf("Read product docs", "Write requirements"), AgentStatus.IDLE),
        // 20. Project Coordination
        AgentInfo("AGT-39", "CONDUCTOR", Department.COORDINATION, "Sprint planning and coordination",
            "تخطيط الدورات والتنسيق", listOf("Sprint plans", "Dependencies", "Status reports"),
            listOf("Read tasks", "Assign agents"), AgentStatus.WORKING),
        AgentInfo("AGT-40", "LEDGER", Department.COORDINATION, "Tracking, audit and reporting",
            "التتبع والتدقيق والتقارير", listOf("Audit trails", "Time tracking", "Reports"),
            listOf("Read audit log", "Write reports"), AgentStatus.IDLE)
    )

    fun byDepartment(): List<Pair<Department, List<AgentInfo>>> =
        departments.map { dep -> dep to agents.filter { it.department == dep } }

    fun find(id: String): AgentInfo? = agents.firstOrNull { it.id == id }

    fun count(status: AgentStatus): Int = agents.count { it.status == status }

    fun search(query: String): List<AgentInfo> {
        if (query.isBlank()) return agents
        val q = query.trim()
        return agents.filter {
            it.name.contains(q, true) || it.id.contains(q, true) || it.roleEn.contains(q, true) ||
                it.department.title(Lang.EN).contains(q, true) || it.department.title(Lang.AR).contains(q, true) ||
                it.capabilities.any { c -> c.contains(q, true) }
        }
    }
}
