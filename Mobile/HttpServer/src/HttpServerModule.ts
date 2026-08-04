import { NativeModule, requireNativeModule } from 'expo';

declare class HttpServerModule extends NativeModule<{}> {}

export default requireNativeModule<HttpServerModule>('HttpServer');
