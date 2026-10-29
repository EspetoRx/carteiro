export type ProtocolType =
  | "http"
  | "websocket"
  | "socketio"
  | "graphql"
  | "grpc"
  | "mqtt"
  | "eventstream";

export type SocketIoClientVersion = "v2" | "v3" | "v4";

export interface ProtocolMessage {
  id: string;
  timestamp: number;
  direction: "in" | "out" | "system";
  topic?: string; // Para MQTT ou Socket.io event name
  data: string;
  isBinary?: boolean;
}

export type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "error";

export interface WebSocketConfig {
  url: string;
  protocols?: string[];
  headers?: Array<{ key: string; value: string; enabled: boolean }>;
}

export interface SocketIoConfig {
  url: string;
  path?: string;
  clientVersion?: SocketIoClientVersion;
  transports?: ("websocket" | "polling")[];
  event?: string; // Default event to listen/emit
}

export interface GraphqlConfig {
  url: string;
  query: string;
  variables: string;
  headers?: string;
}

export interface GrpcConfig {
  url: string; // ex: grpcb.in:9000 ou https://grpcb.in:9000
  service?: string;
  method?: string;
  protoDefinition?: string;
  requestMessage: string;
  metadata?: Array<{ key: string; value: string; enabled: boolean }>;
}

export interface MqttConfig {
  url: string; // ex: wss://broker.emqx.io:8084/mqtt
  clientId?: string;
  topic: string;
  qos: 0 | 1 | 2;
  username?: string;
  password?: string;
}

export interface EventStreamConfig {
  url: string;
  headers?: Array<{ key: string; value: string; enabled: boolean }>;
}

export interface ProtocolRequestConfig {
  url?: string;
  path?: string;
  protocols?: string[];
  headers?: string;
  clientVersion?: SocketIoClientVersion;
  transports?: ("websocket" | "polling")[];
  event?: string;
  message?: string;
  query?: string;
  variables?: string;
  service?: string;
  method?: string;
  serviceMethod?: string;
  protoDefinition?: string;
  requestMessage?: string;
  metadata?: Array<{ key: string; value: string; enabled: boolean }>;
  topic?: string;
  payload?: string;
  qos?: 0 | 1 | 2;
  clientId?: string;
  username?: string;
  password?: string;
}
