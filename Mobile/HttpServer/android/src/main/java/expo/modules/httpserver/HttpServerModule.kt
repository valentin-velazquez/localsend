package expo.modules.httpserver

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class HttpServerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("HttpServer")
  }
}
