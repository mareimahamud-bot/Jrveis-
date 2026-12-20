package com.gerviz.app.core.network
import retrofit2.http.*
/** Endpoints verified in existing JRVEIS backend source (Fastify). Base URL is user-configured; no secrets in code. */
interface GervizApi {
    @GET("health") suspend fun health(): Map<String, Any>
    @GET("health/ready") suspend fun healthReady(): Map<String, Any>
    @POST("api/v1/auth/login") suspend fun login(@Body body: LoginRequest): AuthResponse
    @POST("api/v1/auth/register") suspend fun register(@Body body: LoginRequest): AuthResponse
    @GET("api/v1/auth/me") suspend fun me(): Map<String, Any>
    @POST("api/v1/jarvis/chat") suspend fun chat(@Body body: ChatRequest): ChatResponse
    @GET("api/v1/jarvis/conversations") suspend fun conversations(): List<Map<String, Any>>
    @GET("api/v1/agents") suspend fun agents(): List<AgentDto>
    @GET("api/v1/agents/status") suspend fun agentsStatus(): Map<String, Any>
    @GET("api/v1/agents/departments") suspend fun departments(): List<Map<String, Any>>
    @POST("api/v1/agents/route") suspend fun routeAgent(@Body body: Map<String, String>): Map<String, Any>
    @GET("api/v1/tasks") suspend fun tasks(): List<TaskDto>
    @POST("api/v1/tasks") suspend fun createTask(@Body body: Map<String, String>): TaskDto
    @POST("api/v1/tasks/{id}/cancel") suspend fun cancelTask(@Path("id") id: String): Map<String, Any>
    @GET("api/v1/projects") suspend fun projects(): List<ProjectDto>
    @POST("api/v1/projects") suspend fun createProject(@Body body: Map<String, String>): ProjectDto
    @GET("api/v1/memory") suspend fun memory(): List<Map<String, Any>>
    @GET("api/v1/notifications") suspend fun notifications(): List<Map<String, Any>>
    @GET("api/v1/models/providers") suspend fun modelProviders(): List<Map<String, Any>>
    @GET("api/v1/models/health") suspend fun modelsHealth(): Map<String, Any>
}
data class LoginRequest(val email: String, val password: String)
data class AuthResponse(val token: String? = null, val accessToken: String? = null)
data class ChatRequest(val message: String, val conversationId: String? = null)
data class ChatResponse(val reply: String? = null, val message: String? = null, val conversationId: String? = null)
data class AgentDto(val id: String = "", val name: String = "", val department: String? = null, val status: String? = null)
data class TaskDto(val id: String = "", val title: String = "", val status: String? = null)
data class ProjectDto(val id: String = "", val name: String = "", val status: String? = null)
