import { All, Controller, Req, Res, OnModuleInit } from "@nestjs/common";
import type { Request, Response } from "express";
import { initAuth, auth } from "./auth";

@Controller("api/auth")
export class AuthController implements OnModuleInit {
  private isInitialized = false;

  async onModuleInit() {
    // Initialize Better Auth dengan Prisma 7
    await initAuth();
    this.isInitialized = true;
    console.log("Better Auth initialized successfully");
  }

  @All("*")
  async handleAuth(@Req() req: Request, @Res() res: Response) {
    if (!this.isInitialized) {
      return res.status(503).json({ 
        error: "Service Unavailable", 
        message: "Authentication service is initializing" 
      });
    }
    
    try {
      return auth.handler(req, res);
    } catch (error) {
      console.error("Auth error:", error);
      return res.status(500).json({
        error: "Internal Server Error",
        message: "Authentication failed"
      });
    }
  }
}
