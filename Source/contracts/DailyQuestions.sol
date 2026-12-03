// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

library DailyQuestions {
    uint256 private constant CATALOG_SIZE = 12;

    struct Question {
        string id;
        string prompt;
        string rules;
    }

    function forSlot(uint64 day, uint256 slot) internal pure returns (Question memory) {
        uint256 index = (uint256(day) * 5 + slot) % CATALOG_SIZE;
        if (index == 0) return _price("btc-up", "BTC", "close above its UTC open", "close > open");
        if (index == 1) return _price("eth-up", "ETH", "close above its UTC open", "close > open");
        if (index == 2) return _price("sol-up", "SOL", "close above its UTC open", "close > open");
        if (index == 3) return _price("xrp-up", "XRP", "close above its UTC open", "close > open");
        if (index == 4) return _price("doge-move", "DOGE", "move at least 3% from open to close", "abs(close / open - 1) >= 0.03");
        if (index == 5) return _price("link-high", "LINK", "reach 5% above its UTC open", "high / open >= 1.05");
        if (index == 6) return _price("avax-up", "AVAX", "close above its UTC open", "close > open");
        if (index == 7) return _price("ada-range", "ADA", "have a UTC trading range of at least 4%", "(high - low) / open >= 0.04");
        if (index == 8) return _price("btc-range", "BTC", "have a UTC trading range of at least 2%", "(high - low) / open >= 0.02");
        if (index == 9) return _price("eth-down", "ETH", "close at least 2% below its UTC open", "close / open <= 0.98");
        if (index == 10) return _price("sol-range", "SOL", "have a UTC trading range of at least 5%", "(high - low) / open >= 0.05");
        return _price("xrp-high", "XRP", "reach 4% above its UTC open", "high / open >= 1.04");
    }

    function _price(string memory id, string memory asset, string memory condition, string memory predicate)
        private pure returns (Question memory)
    {
        return Question({
            id: id,
            prompt: string.concat("Will ", asset, "/USD ", condition, "?"),
            rules: string.concat(
                "Use the Coinbase Exchange ", asset, "-USD daily candle beginning at 00:00 UTC on the market day. ",
                "Resolve Yes if ", predicate, "; otherwise No. Data: https://api.exchange.coinbase.com/products/",
                asset, "-USD/candles?granularity=86400. If unavailable throughout the settlement window, leave the round unfinalized for refunds."
            )
        });
    }
}
