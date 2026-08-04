import { registerWebModule, NativeModule } from 'expo';

class HttpServerModule extends NativeModule<{}> {}

export default registerWebModule(HttpServerModule, 'HttpServerModule');
