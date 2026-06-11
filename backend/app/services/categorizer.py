CATEGORY_KEYWORDS = {
    "Groceries": ["walmart", "target", "kroger", "whole foods", "trader joe", "costco"],
    "Dining": ["starbucks", "chipotle", "restaurant", "cafe", "pizza", "taco"],
    "Travel": ["delta", "united", "uber", "lyft", "hotel", "airbnb"],
    "Utilities": ["electric", "water", "internet", "verizon", "at&t", "xfinity"],
    "Entertainment": ["netflix", "spotify", "cinema", "hulu", "ticketmaster"],
    "Electronics": ["best buy", "apple", "micro center", "b&h", "samsung"],
}


def categorize_merchant(merchant: str) -> str:
    normalized = merchant.lower()
    for category, keywords in CATEGORY_KEYWORDS.items():
        if any(keyword in normalized for keyword in keywords):
            return category
    return "Uncategorized"
