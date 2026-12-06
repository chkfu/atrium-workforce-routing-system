from src.modules.test_load_latency import TestLoadLat


class Main:
    def __init__(self):
        self.test_load_lat = TestLoadLat()


app = Main()
app.test_load_lat.class_handler()
