import time
import random
import json
import urllib.request
import urllib.error

# Config
GATEWAY_URL = "http://localhost:5000/api/events"
TICK_INTERVAL = 4.0  # seconds between simulated events

# User IDs list to draw from
USERS = [
    {"userId": "USER-9281", "name": "Elena Rostova", "country": "Estonia"},
    {"userId": "USER-3042", "name": "David Miller", "country": "United States"},
    {"userId": "USER-7719", "name": "Yuki Tanaka", "country": "Japan"},
    {"userId": "USER-1102", "name": "Marcus Aurelius", "country": "Italy"},
    {"userId": "USER-5582", "name": "Fatima Al-Sayed", "country": "United Arab Emirates"},
    {"userId": "USER-4920", "name": "Jane Doe", "country": "Canada"}
]

# Destination account tags
DESTINATIONS = [
    "ACCNT-990823 (Crypto Vault)",
    "ACCNT-110283 (Shell Corporation Inc.)",
    "ACCNT-882910 (Escrow Service)",
    "ACCNT-203918 (Standard Savings)",
    "ACCNT-772918 (Online Merchant)",
    "ACCNT-448201 (Private Offshore Trust)"
]

# Profile Simulators
def generate_safe_profile(user):
    """
    Profile 1: Normal, everyday financial behavior.
    Low transaction amount, normal device telemetry, standard location, no anomalies.
    """
    amount = round(random.uniform(10.0, 350.0), 2)
    dest = random.choice([DESTINATIONS[3], DESTINATIONS[4]])
    
    return {
        "transactionId": f"TXN-{random.randint(100000, 999999)}",
        "userId": user["userId"],
        "userName": user["name"],
        "amount": amount,
        "destination": dest,
        "ipAddress": f"192.168.1.{random.randint(2, 254)}",
        "location": user["country"],
        "vpnActive": False,
        "remoteAccessActive": False,
        "biometricAnomalyIndex": round(random.uniform(0.01, 0.12), 3),
        "quantumExfiltrationSize": round(random.uniform(0.01, 0.85), 3),
        "threatVector": "NONE"
    }

def generate_social_engineering_profile(user):
    """
    Profile 2: User is manipulated under social engineering (e.g. voice cloning scam).
    Active remote access software (AnyDesk/TeamViewer), high biometric anomaly (jittery cursor, hesitation),
    high transaction amount.
    """
    amount = round(random.uniform(2500.0, 9500.0), 2)
    dest = DESTINATIONS[0] # Crypto vault
    
    return {
        "transactionId": f"TXN-{random.randint(100000, 999999)}",
        "userId": user["userId"],
        "userName": user["name"],
        "amount": amount,
        "destination": dest,
        "ipAddress": f"104.244.42.{random.randint(1, 254)}",
        "location": user["country"],
        "vpnActive": random.choice([True, False]),
        "remoteAccessActive": True,
        "biometricAnomalyIndex": round(random.uniform(0.72, 0.98), 3),
        "quantumExfiltrationSize": round(random.uniform(0.5, 3.2), 3),
        "threatVector": "SOCIAL_ENGINEERING"
    }

def generate_credential_stuffing_profile(user):
    """
    Profile 3: Account takeover.
    Login and rapid transfer from high-risk VPN/IP, mismatched geolocation,
    moderate biometric anomaly (unfamiliar typing speed/device fingerprint).
    """
    amount = round(random.uniform(1200.0, 4800.0), 2)
    dest = DESTINATIONS[1] # Shell corporation
    
    vpn_countries = ["Seychelles", "Cayman Islands", "Panama", "North Korea"]
    
    return {
        "transactionId": f"TXN-{random.randint(100000, 999999)}",
        "userId": user["userId"],
        "userName": user["name"],
        "amount": amount,
        "destination": dest,
        "ipAddress": f"45.223.12.{random.randint(1, 254)}",
        "location": random.choice(vpn_countries),
        "vpnActive": True,
        "remoteAccessActive": False,
        "biometricAnomalyIndex": round(random.uniform(0.45, 0.70), 3),
        "quantumExfiltrationSize": round(random.uniform(0.1, 1.5), 3),
        "threatVector": "ACCOUNT_TAKEOVER"
    }

def generate_quantum_exfiltration_profile(user):
    """
    Profile 4: Harvest-Now-Decrypt-Later Quantum Exfiltration.
    Massive encrypted packet upload detected concurrently in network telemetry.
    """
    amount = round(random.uniform(5.0, 150.0), 2) # Transaction itself might be small/inconspicuous
    dest = DESTINATIONS[4]
    
    # Large payload upload in background
    quantum_payload = round(random.uniform(85.0, 680.0), 2) # MB
    
    return {
        "transactionId": f"TXN-{random.randint(100000, 999999)}",
        "userId": user["userId"],
        "userName": user["name"],
        "amount": amount,
        "destination": dest,
        "ipAddress": f"185.112.144.{random.randint(1, 254)}",
        "location": "Eastern Europe",
        "vpnActive": True,
        "remoteAccessActive": False,
        "biometricAnomalyIndex": round(random.uniform(0.05, 0.22), 3),
        "quantumExfiltrationSize": quantum_payload,
        "threatVector": "QUANTUM_EXFILTRATION"
    }

# Machine Learning Correlation Engine (Mock)
def evaluate_correlation_risk(data):
    """
    Evaluates cybersecurity telemetry and transaction parameters to compute an overall risk score
    and class verdict. Mimics a Random Forest or Gradient Boosted classifier.
    """
    score = 0.0
    triggers = []

    # 1. Evaluate Remote Access Software
    if data["remoteAccessActive"]:
        score += 55.0
        triggers.append("Active Remote Access tool (AnyDesk/TeamViewer)")
        
    # 2. Evaluate Biometric Mouse/Typing Hesitation & Jitter
    if data["biometricAnomalyIndex"] > 0.70:
        score += 25.0
        triggers.append(f"Highly anomalous behavioral biometrics (Anomaly index: {data['biometricAnomalyIndex']})")
    elif data["biometricAnomalyIndex"] > 0.40:
        score += 10.0
        triggers.append("Moderate biometric/device interaction drift")

    # 3. Evaluate Connection Metadata (VPN & Geolocation mismatch)
    if data["vpnActive"]:
        score += 15.0
        triggers.append(f"VPN routing detected via high-risk region: {data['location']}")

    # 4. Evaluate Financial Risk / Escalation weights
    if data["amount"] > 5000.0:
        score += 15.0
        triggers.append(f"High-velocity transfer value (${data['amount']})")
    elif data["amount"] > 1000.0:
        score += 5.0

    # 5. Evaluate Quantum Exfiltration Telemetry
    if data["quantumExfiltrationSize"] > 50.0:
        # Huge exfiltration detected
        score += 75.0
        triggers.append(f"Concurrent quantum exfiltration indicator: massive bulk encrypted transfer ({data['quantumExfiltrationSize']} MB)")

    # Ensure risk score is capped between 0 and 100
    risk_score = min(max(round(score, 1), 0.0), 100.0)

    # Classification threshold
    if risk_score >= 60.0:
        classification = "BLOCKED"
    elif risk_score >= 25.0:
        classification = "WARNING"
    else:
        classification = "SAFE"

    # Explainable AI report generation
    if classification == "SAFE":
        explanation = "Transaction processed normally. Telemetry patterns align with baseline authorization profile."
    else:
        explanation = f"Zero-Trust dynamic intervention triggered: {classification} ({risk_score}% threat index). "
        explanation += "Detected flags: " + "; ".join(triggers) + "."

    return risk_score, classification, explanation

def main():
    print("==================================================================")
    print("   SENTINELFLOW AI - CYBER-TELEMETRY & TRANSACTION TRAFFIC SIMULATOR")
    print(f"   Target Gateway: {GATEWAY_URL}")
    print(f"   Tick Interval: {TICK_INTERVAL} seconds")
    print("==================================================================")
    print("Press Ctrl+C to terminate simulation.\n")

    while True:
        # Pick a random user
        user = random.choice(USERS)
        
        # Decide which type of event to simulate
        # 60% normal transactions, 15% social engineering scams, 15% account takeover, 10% quantum exfil
        roll = random.random()
        if roll < 0.60:
            raw_event = generate_safe_profile(user)
        elif roll < 0.75:
            raw_event = generate_social_engineering_profile(user)
        elif roll < 0.90:
            raw_event = generate_credential_stuffing_profile(user)
        else:
            raw_event = generate_quantum_exfiltration_profile(user)

        # Run correlation and classification
        risk_score, classification, explanation = evaluate_correlation_risk(raw_event)
        
        # Assemble final transaction payload
        payload = {
            **raw_event,
            "threatScore": risk_score,
            "classification": classification,
            "explanation": explanation
        }

        # Send event to gateway
        try:
            req_data = json.dumps(payload).encode('utf-8')
            req = urllib.request.Request(
                GATEWAY_URL, 
                data=req_data, 
                headers={'Content-Type': 'application/json'}
            )
            
            with urllib.request.urlopen(req, timeout=3) as response:
                res_body = response.read().decode('utf-8')
                res_json = json.loads(res_body)
                
                # Visual output in console
                status_symbol = "[✓ SAFE]" if classification == "SAFE" else "[! WARN]" if classification == "WARNING" else "[✖ BLOCK]"
                print(f"{status_symbol} Txn {payload['transactionId']} | User: {payload['userName']} | Amount: ${payload['amount']} | Threat: {risk_score}% -> Server Res: {res_json.get('riskVerdict')}")
                if classification != "SAFE":
                    print(f"         └─ Reason: {explanation}\n")
        
        except urllib.error.URLError as e:
            print(f"[Gateway Error] Could not connect to gateway server at {GATEWAY_URL}. Retrying on next tick...")
            print(f"                Details: {e.reason}\n")
        except Exception as e:
            print(f"[Simulation Error] Unexpected error encountered: {str(e)}\n")

        time.sleep(TICK_INTERVAL)

if __name__ == "__main__":
    main()
