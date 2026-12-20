package com.gerviz.app

import com.gerviz.app.core.data.AgentCatalog
import com.gerviz.app.core.data.AgentStatus
import com.gerviz.app.core.data.Department
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AgentCatalogTest {
    @Test fun fortyAgentsWithUniqueIds() {
        assertEquals(40, AgentCatalog.agents.size)
        assertEquals(40, AgentCatalog.agents.map { it.id }.distinct().size)
    }

    @Test fun twentyDepartmentsTwoAgentsEach() {
        assertEquals(20, Department.entries.size)
        Department.entries.forEach { dep ->
            assertEquals(dep.name, 2, AgentCatalog.agents.count { it.department == dep })
        }
    }

    @Test fun everyAgentDeclaresCapabilitiesAndPermissions() {
        AgentCatalog.agents.forEach { agent ->
            assertTrue(agent.id, agent.capabilities.isNotEmpty())
            assertTrue(agent.id, agent.permissions.isNotEmpty())
        }
    }

    @Test fun statusCountsAddUp() {
        val total = AgentStatus.entries.sumOf { AgentCatalog.count(it) }
        assertEquals(40, total)
    }
}
