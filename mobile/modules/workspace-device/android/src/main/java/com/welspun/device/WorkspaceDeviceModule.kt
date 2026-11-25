package com.welspun.device

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.ConnectivityManager
import android.net.Network
import android.os.ParcelFileDescriptor
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.io.File

class WorkspaceDeviceModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext)
  private val connectivity get() = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
  private var callback: ConnectivityManager.NetworkCallback? = null

  override fun definition() = ModuleDefinition {
    Name("WorkspaceDevice")
    Events("connectivity")
    Function("online") { connectivity.activeNetwork != null }
    OnStartObserving {
      val listener = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) { sendEvent("connectivity", mapOf("online" to true)) }
        override fun onLost(network: Network) { sendEvent("connectivity", mapOf("online" to (connectivity.activeNetwork != null))) }
      }
      callback = listener
      connectivity.registerDefaultNetworkCallback(listener)
    }
    OnStopObserving {
      callback?.let { connectivity.unregisterNetworkCallback(it) }
      callback = null
    }
    AsyncFunction("renderPdf") { encoded: String, index: Int ->
      require(encoded.length <= 7 * 1024 * 1024)
      val file = File.createTempFile("evidence-", ".pdf", context.cacheDir)
      try {
        file.writeBytes(Base64.decode(encoded, Base64.DEFAULT))
        ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { fd ->
          PdfRenderer(fd).use { renderer ->
            renderer.openPage(index).use { page ->
              val scale = 1400.0 / maxOf(page.width, page.height)
              val bitmap = Bitmap.createBitmap(maxOf(1,(page.width * scale).toInt()), maxOf(1,(page.height * scale).toInt()), Bitmap.Config.ARGB_8888)
              try {
                bitmap.eraseColor(Color.WHITE)
                page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                val bytes = ByteArrayOutputStream()
                bitmap.compress(Bitmap.CompressFormat.PNG, 100, bytes)
                mapOf("uri" to ("data:image/png;base64," + Base64.encodeToString(bytes.toByteArray(),Base64.NO_WRAP)), "pages" to renderer.pageCount)
              } finally { bitmap.recycle() }
            }
          }
        }
      } finally { file.delete() }
    }
  }
}
