from fastapi_mail import FastMail, MessageSchema, ConnectionConfig, MessageType
from pydantic import EmailStr
from typing import List
import os
from dotenv import load_dotenv

def get_mail_conf():
    # Force reload of environment variables
    load_dotenv(override=True)
    
    # Debug print the values being loaded (masking full password)
    user = os.getenv("MAIL_USERNAME")
    pwd = os.getenv("MAIL_PASSWORD", "")
    port = os.getenv("MAIL_PORT")
    server = os.getenv("MAIL_SERVER")
    starttls = os.getenv("MAIL_STARTTLS")
    ssltls = os.getenv("MAIL_SSL_TLS")
    
    masked_pwd = (pwd[:2] + "****" + pwd[-2:]) if len(pwd) > 4 else "****"
    
    print(f"--- MAIL CONFIG DEBUG ---")
    print(f"USER: {user}")
    print(f"PWD: {masked_pwd} (len: {len(pwd)})")
    print(f"PORT: {port}")
    print(f"SERVER: {server}")
    print(f"STARTTLS: {starttls}")
    print(f"SSL_TLS: {ssltls}")
    print(f"-------------------------")

    return ConnectionConfig(
        MAIL_USERNAME=user,
        MAIL_PASSWORD=pwd,
        MAIL_FROM=os.getenv("MAIL_FROM", user),
        MAIL_PORT=int(port) if port else 465,
        MAIL_SERVER=server,
        MAIL_STARTTLS=starttls == "True",
        MAIL_SSL_TLS=ssltls == "True",
        USE_CREDENTIALS=True,
        VALIDATE_CERTS=True,
        TIMEOUT=15
    )

async def send_otp_email(email: EmailStr, otp: str):
    conf = get_mail_conf()
    
    html = f"""
    <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>Password Reset Request</h2>
        <p>Your OTP code is: <strong>{otp}</strong></p>
        <p>This code will expire in 10 minutes.</p>
        <p>If you did not request this, please ignore this email.</p>
    </div>
    """

    message = MessageSchema(
        subject="Password Reset OTP",
        recipients=[email],
        body=html,
        subtype=MessageType.html
    )

    try:
        fm = FastMail(conf)
        print(f"DEBUG: Attempting to send message to {email}...")
        await fm.send_message(message)
        print("DEBUG: Email sent successfully!")
    except Exception as e:
        print(f"DEBUG: Failed to send email: {str(e)}")
        raise e
