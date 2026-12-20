package com.gerviz.app
import com.gerviz.app.core.data.AgentCatalog
import org.junit.Assert.assertEquals
import org.junit.Test
class AgentCatalogTest {
    @Test fun fiftyInnovationAgents() { assertEquals(50, AgentCatalog.innovation50.size)
        assertEquals(50, AgentCatalog.innovation50.map { it.id }.distinct().size) }
}
