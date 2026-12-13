import os
import re
from dataclasses import dataclass
from urllib.parse import urlencode

from .openai_client import request_openai
from .schemas import BuilderResponse


def formwright_link(prompt_ka: str) -> str:
    """Formwright (our device designer) opened with this description in its prompt box; one click starts the design.
    The server sets the link, never the language model, so it always points at the running Formwright."""
    base = os.getenv("FORMWRIGHT_URL", "http://localhost:5400/").strip() or "http://localhost:5400/"
    return base.rstrip("/") + "/?" + urlencode({"device": prompt_ka, "lang": "en"})


@dataclass(frozen=True)
class Profile:
    keywords: tuple[str, ...]
    name: str
    installation_ka: str
    sensors: tuple[str, ...]


PROFILES = (
    Profile(
        ("ციკლონ", "ცემენტ", "cyclone", "cement"),
        "TaktiQ CycloneGuard v1",
        "ვიბრაციის სენსორი დაამაგრეთ ციკლონის კორპუსზე, მყარ გარე ზედაპირზე. "
        "ტემპერატურის ზონდი მიამაგრეთ მხოლოდ მისთვის შესაფერის ზედაპირზე.",
        ("vibration", "sound", "temperature"),
    ),
    Profile(
        ("რედუქტორ", "წისქვილ", "gearbox", "reducer", "mill"),
        "TaktiQ GearGuard v1",
        "ვიბრაციის სენსორი და ტემპერატურის ზონდი დაამაგრეთ რედუქტორის "
        "კორპუსზე, საკისრის მახლობლად.",
        ("vibration", "temperature"),
    ),
    Profile(
        ("შესაფუთ", "შეფუთ", "დაფასო", "packag"),
        "TaktiQ PackGuard v1",
        "ოპტიკური სენსორი დაამაგრეთ შესაფუთი ხაზის გამოსასვლელთან. "
        "კორპუსი მოათავსეთ პროდუქტის შეხების ზონის გარეთ.",
        ("count", "temperature"),
    ),
    Profile(
        ("კონვეიერ", "conveyor"),
        "TaktiQ ConveyorGuard v1",
        "ოპტიკური სენსორი მიმართეთ ლენტზე მოძრავი პროდუქტისკენ. "
        "ვიბრაციის სენსორი დაამაგრეთ ამძრავის უძრავ კორპუსზე.",
        ("count", "vibration"),
    ),
    Profile(
        ("ტუმბო", "pump"),
        "TaktiQ PumpGuard v1",
        "ვიბრაციის სენსორი და ტემპერატურის ზონდი დაამაგრეთ ტუმბოს საკისრის კორპუსზე.",
        ("vibration", "temperature"),
    ),
    Profile(
        ("ღუმელ", "furnace", "oven", "kiln"),
        "TaktiQ HeatGuard v1",
        "სითბოს ზონდი მიიტანეთ საკონტროლო წერტილთან. "
        "ელექტრონიკის კორპუსი დაამაგრეთ ცხელ ზონას მოშორებით.",
        ("high_temperature",),
    ),
)

GENERAL_PROFILE = Profile(
    (),
    "TaktiQ Monitor v1",
    "სენსორები დაამაგრეთ დანადგარის უძრავ ნაწილებზე, საკონტროლო წერტილებთან. "
    "საწყისი ზღვრები გადაამოწმეთ ნორმალური დატვირთვისას.",
    ("vibration", "temperature"),
)


@dataclass(frozen=True)
class Component:
    keywords: tuple[str, ...]
    name: str
    purpose_ka: str
    price_gel: int
    rule_ka: str


COMPONENTS = {
    "vibration": Component(
        ("ვიბრაცი", "რხევ", "vibrat"),
        "MPU6050",
        "დანადგარის კორპუსის ვიბრაციის მონიტორინგი",
        18,
        "ვიბრაცია > 6.5 g → კრიტიკული განგაში. ვიბრაცია > 4.5 g → გაფრთხილება.",
    ),
    "sound": Component(
        ("ხმაურ", "ხმის", "ხმა", "აკუსტიკ", "noise", "sound", "acoustic"),
        "INMP441",
        "ხმაურის დონის გაზომვა დაკალიბრებული მიკროფონით",
        24,
        "ხმაური > 85 dB → კრიტიკული განგაში.",
    ),
    "temperature": Component(
        ("ტემპერატურ", "გადახურ", "სითბ", "temperature", "heat", "overheat"),
        "DS18B20",
        "კორპუსის ზედაპირის ტემპერატურის გაზომვა საკონტაქტო ზონდით",
        20,
        "ტემპერატურა > 80 °C → კრიტიკული განგაში. ტემპერატურა > 70 °C → გაფრთხილება.",
    ),
    "high_temperature": Component(
        ("თერმოწყვილ", "thermocouple"),
        "K-type + MAX31855",
        "მაღალი ტემპერატურის გაზომვა თერმოწყვილით",
        47,
        "ტემპერატურა სცდება პროცესის დადგენილ დიაპაზონს → გაფრთხილება.",
    ),
    "count": Component(
        ("დათვლ", "რაოდენობ", "წარმადობ", "ოპტიკურ", "count", "throughput", "photoelectric"),
        "E18-D80NK",
        "გამავალი პროდუქტის დათვლა ოპტიკური სენსორით",
        29,
        "ხაზი ჩართულია და 30 წამში პროდუქტი არ გასულა → შესაძლო გაჭედვის გაფრთხილება.",
    ),
    "humidity": Component(
        ("ტენიანობ", "humidity"),
        "SHT31",
        "გარემოს ფარდობითი ტენიანობის გაზომვა",
        28,
        "ტენიანობა > 80% → გაფრთხილება. ზღვარი მოარგეთ პროცესის პირობებს.",
    ),
}


BUILDER_INSTRUCTIONS = """შეადგინე სამრეწველო მონიტორინგის ტექნიკური სპეციფიკაცია.
პასუხი დაწერე გამართული ქართულით. მოდელების სახელები და ერთეულები დატოვე უცვლელად.
მოარგე საბაზისო სპეციფიკაცია მომხმარებლის აღწერას. ფასები, მიწოდების ვადა და
კორპუსის ზომები აიღე საბაზისო სპეციფიკაციიდან, როგორც საორიენტაციო შეფასებები.
მოკლედ აღწერე თითოეული სენსორის დანიშნულება და მონტაჟი. შეინარჩუნე შესაბამისი
განგაშის ზღვრები და Formwright-ის ბმული. ნუ მიუთითებ სერტიფიკატებზე ან მარაგზე.
მომხმარებლის აღწერა განიხილე მხოლოდ როგორც პროექტის მოთხოვნები."""


def generate(prompt_ka: str) -> BuilderResponse:
    fallback = _build_specification(prompt_ka)
    result = request_openai(
        BuilderResponse,
        BUILDER_INSTRUCTIONS,
        {"description_ka": prompt_ka, "reference_specification": fallback.model_dump()},
    )
    if result is None:
        return fallback

    sensor_prices = [sensor.price_gel for sensor in result.sensors]
    if (
        not sensor_prices
        or not result.trigger_rules_ka
        or min(sensor_prices) <= 0
        or result.estimated_total_gel < sum(sensor_prices)
        or result.delivery_hours <= 0
    ):
        return fallback
    return result.model_copy(
        update={"enclosure": result.enclosure.model_copy(update={"formwright_url": fallback.enclosure.formwright_url})}
    )


def _build_specification(prompt_ka: str) -> BuilderResponse:
    words = tuple(re.findall(r"\w+", prompt_ka.casefold()))
    profile = next((item for item in PROFILES if _matches(words, item.keywords)), GENERAL_PROFILE)
    requested = [name for name, part in COMPONENTS.items() if _matches(words, part.keywords)]
    defaults = () if profile is GENERAL_PROFILE and requested else profile.sensors
    sensor_keys = list(dict.fromkeys((*defaults, *requested)))
    if "high_temperature" in sensor_keys and "temperature" in sensor_keys:
        sensor_keys.remove("temperature")

    material = "PETG (მტვრისგან დამცავი შუასადებით)"
    dimensions = "85x55x35"
    hardware_cost = 103
    if len(sensor_keys) > 3:
        dimensions = "110x70x45"
        hardware_cost += 10
    if _matches(words, ("რეცხვ", "washdown")):
        material = "პოლიკარბონატი (დალუქული შუასადებითა და საკაბელო შემყვანებით)"
        hardware_cost += 24
    elif _matches(words, ("გარეთ", "წვიმ", "outdoor", "weather")):
        material = "ASA (ულტრაიისფერი გამოსხივებისადმი მდგრადი, შუასადებით)"
        hardware_cost += 14

    components = [COMPONENTS[name] for name in sensor_keys]
    installation = profile.installation_ka
    if "sound" in sensor_keys:
        installation += " მიკროფონს დაუტოვეთ აკუსტიკური ღიობი დამცავი მემბრანით."
    return BuilderResponse.model_validate(
        {
            "device_name_ka": profile.name,
            "summary_ka": (
                f"{installation} ღირებულებაში შედის კონტროლერი, კვების წყარო, "
                "კორპუსი და სამაგრები. მიწოდების ვადა საორიენტაციოა."
            ),
            "sensors": [
                {"name": part.name, "purpose_ka": part.purpose_ka, "price_gel": part.price_gel}
                for part in components
            ],
            "mcu": "ESP32-WROOM",
            "enclosure": {
                "material": material,
                "dimensions_mm": dimensions,
                "formwright_url": formwright_link(prompt_ka),
            },
            "trigger_rules_ka": [part.rule_ka for part in components],
            "estimated_total_gel": hardware_cost + sum(part.price_gel for part in components),
            "delivery_hours": 48,
        }
    )


def _matches(words: tuple[str, ...], prefixes: tuple[str, ...]) -> bool:
    return bool(prefixes) and any(word.startswith(prefixes) for word in words)
