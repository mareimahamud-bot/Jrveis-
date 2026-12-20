package com.gerviz.app.core.network
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit
object ApiClient {
    /** Returns null until user configures backend URL in Settings (honest not-connected state). */
    fun create(baseUrl: String, tokenProvider: () -> String?): GervizApi? {
        if (baseUrl.isBlank()) return null
        val url = if (baseUrl.endsWith("/")) baseUrl else "$baseUrl/"
        val client = OkHttpClient.Builder().connectTimeout(20, TimeUnit.SECONDS).readTimeout(120, TimeUnit.SECONDS)
            .addInterceptor(Interceptor { chain ->
                val b = chain.request().newBuilder()
                tokenProvider()?.let { b.header("Authorization", "Bearer $it") }
                chain.proceed(b.build()) }).build()
        return Retrofit.Builder().baseUrl(url).client(client).addConverterFactory(GsonConverterFactory.create()).build().create(GervizApi::class.java)
    }
}
