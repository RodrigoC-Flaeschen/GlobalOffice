import { SetMetadata } from '@nestjs/common';
export const REQUIRE_MASTER_KEY = 'requireMaster';
export const RequireMaster = () => SetMetadata(REQUIRE_MASTER_KEY, true);
