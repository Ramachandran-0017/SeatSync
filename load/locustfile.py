"""Read-only discovery load. Supply the target using Locust's --host."""

from locust import HttpUser, between, task


class Visitor(HttpUser):
    wait_time = between(0.3, 1.2)
    event_id = None

    @task(1)
    def browse(self):
        res = self.client.get("/api/events")
        if res.ok and (items := res.json()):
            self.event_id = items[0]["id"]

    @task(3)
    def seats(self):
        if self.event_id:
            self.client.get(f"/api/events/{self.event_id}", name="/api/events/{id}")
        else:
            self.browse()
