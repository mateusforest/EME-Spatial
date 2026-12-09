"""Controla a VM do Atlântico e consulta o gateway de vídeo pelo lado do servidor."""

import http.client
import json
import os
import re
from urllib.parse import urlsplit


class Infra:
    def __init__(self):
        self.instance_id = os.environ["ATLANTICO_INSTANCE_OCID"]
        match = re.fullmatch(r"ocid1\.instance\.oc1\.([a-z0-9-]+)\.[a-zA-Z0-9]+", self.instance_id)
        if not match:
            raise ValueError("Informe o OCID da instância do Atlântico.")
        self.health = urlsplit(os.environ["ATLANTICO_HEALTH_URL"])
        if (self.health.scheme != "https" or not self.health.hostname
                or self.health.username is not None or self.health.password is not None
                or self.health.query or self.health.fragment or self.health.path != "/_atlantico/ocupacao"):
            raise ValueError("Informe a URL HTTPS do gateway terminada em /_atlantico/ocupacao.")
        self.token = os.environ["ATLANTICO_HEALTH_TOKEN"]
        if not re.fullmatch(r"[A-Za-z0-9_-]{32,256}", self.token):
            raise ValueError("Informe a chave de monitoramento configurada no gateway.")

        import oci

        signer = oci.auth.signers.InstancePrincipalsSecurityTokenSigner()
        self.compute = oci.core.ComputeClient(
            {"region": match[1]}, signer=signer, timeout=(3, 5),
            retry_strategy=oci.retry.NoneRetryStrategy(),
        )

    def _instance(self):
        result = self.compute.get_instance(self.instance_id)
        if result.data.shape != "VM.GPU.A10.1":
            raise RuntimeError("O acionamento automático requer a máquina virtual VM.GPU.A10.1.")
        return result

    def state(self):
        return self._instance().data.lifecycle_state

    def _action(self, previous, action):
        current = self._instance()
        if current.data.lifecycle_state != previous:
            raise RuntimeError("O estado da máquina mudou. Consulte a instância novamente.")
        self.compute.instance_action(self.instance_id, action, if_match=current.headers["etag"])

    def start(self):
        self._action("STOPPED", "START")

    def stop(self):
        self._action("RUNNING", "SOFTSTOP")

    def snapshot(self) -> tuple[bool, int] | None:
        """Confirma vídeo e ocupação separadamente. None indica telemetria indisponível."""
        conn = http.client.HTTPSConnection(self.health.hostname, self.health.port, timeout=4)
        try:
            conn.request("GET", self.health.path, headers={
                "Authorization": f"Bearer {self.token}",
                "Accept": "application/json",
                "Cache-Control": "no-cache",
            })
            response = conn.getresponse()
            if response.status != 200:
                return None
            raw = response.read(1025)
            if len(raw) > 1024:
                return None
            data = json.loads(raw)
            if not isinstance(data, dict) or type(data.get("ready")) is not bool:
                return None
            count = data.get("viewers")
            return (data["ready"], count) if type(count) is int and count >= 0 else None
        except (OSError, ValueError, http.client.HTTPException):
            return None
        finally:
            conn.close()
