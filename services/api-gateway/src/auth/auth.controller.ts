import { Controller, Post, Patch, Delete, Body, Get, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength, IsOptional, Matches, IsIn } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

// Política de contraseña compartida: mínimo 8 caracteres con al menos una
// letra y un dígito. El frontend valida lo mismo (pattern en los inputs).
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,80}$/;
const PASSWORD_MESSAGE = 'La contraseña debe tener mínimo 8 caracteres con letra y número';

class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  password: string;
}

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8, { message: PASSWORD_MESSAGE })
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  password: string;

  @IsString()
  @MinLength(1)
  full_name: string;

  // Teléfono: mismo formato E.164 que pide el flujo de Google
  // (ej. +584242987214). Opcional para no romper clientes existentes,
  // pero el frontend de registro SIEMPRE lo envía (obligatorio en el form).
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9][0-9\s\-()]{6,19}$/, { message: 'Teléfono inválido' })
  phone?: string;

  // Sin campo role: el registro público siempre crea usuarios 'farmer'.
  // (whitelist/forbidNonWhitelisted rechazan la petición si alguien envía role)
}

class GoogleLoginDto {
  @IsString()
  @MinLength(10)
  credential: string;
}

export class GoogleSetupCompleteDto {
  @IsString()
  @MinLength(10)
  setup_token: string;

  @IsString()
  @MinLength(8, { message: PASSWORD_MESSAGE })
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  password: string;

  @IsString()
  @Matches(/^\+?[0-9][0-9\s\-()]{6,19}$/)
  phone: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  current_password: string;

  @IsString()
  @MinLength(8, { message: PASSWORD_MESSAGE })
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  new_password: string;
}

class DeleteAccountDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  password?: string;
}

class UpdatePlanDto {
  @IsString()
  @IsIn(['free', 'pro', 'business'])
  plan: string;
}

class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  full_name?: string;

  // vacío = quitar el teléfono; si viene con valor debe ser un número plausible
  @IsOptional()
  @IsString()
  @Matches(/^$|^\+?[0-9][0-9\s\-()]{6,19}$/)
  phone?: string;
}

export class VerifyEmailDto {
  @IsString()
  @MinLength(16)
  token: string;
}

export class ResendVerificationDto {
  @IsEmail()
  email: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  email: string;
}

export class ResetPasswordDto {
  @IsString()
  @MinLength(16)
  token: string;

  @IsString()
  @MinLength(8, { message: PASSWORD_MESSAGE })
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  new_password: string;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  // Anti fuerza bruta: máx. 10 intentos/min por IP en endpoints de autenticación
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('login')
  @ApiOperation({ summary: 'User login' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto.email, loginDto.password);
  }

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('register')
  @ApiOperation({ summary: 'Register new user' })
  @ApiResponse({ status: 201, description: 'Registration successful' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(
      registerDto.email,
      registerDto.password,
      registerDto.full_name,
      registerDto.phone,
    );
  }

  // ── Verificación de correo y restablecimiento de contraseña ──────────────

  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @Post('verify-email')
  @ApiOperation({ summary: 'Verify email address using the token sent by email' })
  @ApiResponse({ status: 201, description: 'Email verified' })
  @ApiResponse({ status: 400, description: 'Invalid or expired token' })
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto.token);
  }

  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('resend-verification')
  @ApiOperation({ summary: 'Resend the email verification link' })
  @ApiResponse({ status: 201, description: 'Generic success (does not reveal if email exists)' })
  async resendVerification(@Body() dto: ResendVerificationDto) {
    return this.authService.resendVerification(dto.email);
  }

  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('forgot-password')
  @ApiOperation({ summary: 'Request a password reset link (generic response)' })
  @ApiResponse({ status: 201, description: 'Generic success (does not reveal if email exists)' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('reset-password')
  @ApiOperation({ summary: 'Set a new password using the reset token' })
  @ApiResponse({ status: 201, description: 'Password updated' })
  @ApiResponse({ status: 400, description: 'Invalid or expired token, or invalid password' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.new_password);
  }

  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @Post('google')
  @ApiOperation({ summary: 'Login or register with Google (ID token)' })
  @ApiResponse({
    status: 200,
    description: 'Login successful (existing user) or needs_setup with setup_token (first time)',
  })
  @ApiResponse({ status: 400, description: 'Google login not configured' })
  @ApiResponse({ status: 401, description: 'Invalid Google token' })
  async googleLogin(@Body() googleLoginDto: GoogleLoginDto) {
    return this.authService.loginWithGoogle(googleLoginDto.credential);
  }

  @Post('google/complete')
  @ApiOperation({
    summary: 'Complete first-time Google registration (set password + phone) using setup_token',
  })
  @ApiResponse({ status: 201, description: 'Setup completed, returns JWT' })
  @ApiResponse({ status: 400, description: 'Invalid/expired setup token or invalid data' })
  async googleSetupComplete(@Body() dto: GoogleSetupCompleteDto) {
    return this.authService.completeGoogleSetup(dto.setup_token, dto.password, dto.phone);
  }

  @Get('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user profile' })
  @ApiResponse({ status: 200, description: 'Profile retrieved' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getProfile(@Request() req: any) {
    return req.user;
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change current user password' })
  @ApiResponse({ status: 200, description: 'Password changed' })
  @ApiResponse({ status: 401, description: 'Current password incorrect' })
  async changePassword(@Request() req: any, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(
      req.user.id,
      dto.current_password,
      dto.new_password,
    );
  }

  @Delete('account')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete the authenticated user account and its parcels' })
  @ApiResponse({ status: 200, description: 'Account deleted' })
  @ApiResponse({ status: 400, description: 'Password required' })
  @ApiResponse({ status: 401, description: 'Unauthorized or wrong password' })
  async deleteAccount(@Request() req: any, @Body() dto: DeleteAccountDto) {
    return this.authService.deleteAccount(req.user.id, dto?.password);
  }

  @Patch('plan')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update the current user plan (free | pro | business)' })
  @ApiResponse({ status: 200, description: 'Plan updated' })
  @ApiResponse({ status: 400, description: 'Invalid plan' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updatePlan(@Request() req: any, @Body() dto: UpdatePlanDto) {
    return this.authService.updatePlan(req.user.id, dto.plan);
  }

  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update the current user profile (full_name and/or phone)' })
  @ApiResponse({ status: 200, description: 'Profile updated' })
  @ApiResponse({ status: 400, description: 'Invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updateProfile(@Request() req: any, @Body() dto: UpdateProfileDto) {
    return this.authService.updateProfile(req.user.id, dto);
  }

  @Get('export')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Download all personal data of the authenticated user (data portability)',
  })
  @ApiResponse({ status: 200, description: 'JSON with the user data export' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async exportUserData(@Request() req: any) {
    return this.authService.exportUserData(req.user.id);
  }
}
