import os

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    aws_region: str = os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION", "us-west-2")
    jitsi_domain: str = "meet.jit.si"
    cors_origins: str = "http://localhost:3000"
    meeting_duration_minutes: int = 60

    jaas_app_id: str = ""
    jaas_api_key_id: str = ""
    jaas_private_key_path: str = "jaas_private.pem"

    # GrowSphereBuddy AgentCore runtime (one process, routed by agent_id).
    # Local dev default matches `agentcore dev -p 8090`.
    agentcore_url: str = "http://127.0.0.1:8090/invocations"

    @property
    def jaas_enabled(self) -> bool:
        return bool(self.jaas_app_id and self.jaas_api_key_id)

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
