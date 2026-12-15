import { Controller, Get, Header, Param } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ResEx } from 'src/swagger/response-examples';
import { LocationService } from './location.service';
import { ProvinceCodePipe } from './province-code.pipe';

/**
 * Not in the reference spec: lists for the address form's province → ward
 * selects. The data only changes with a new migration, so clients may cache it.
 */
@ApiTags('Địa giới hành chính (Locations)')
@Controller('locations')
export class LocationController {
  constructor(private readonly locationService: LocationService) {}

  @Get('provinces')
  @Header('Cache-Control', 'public, max-age=86400')
  @ApiOperation({
    summary: 'Danh sách tỉnh/thành phố (sau sắp xếp 07/2025)',
    operationId: 'location_list_provinces',
  })
  @ApiOkResponse({ schema: { example: ResEx.location.provinces } })
  listProvinces() {
    return this.locationService.listProvinces();
  }

  @Get('provinces/:code/wards')
  @Header('Cache-Control', 'public, max-age=86400')
  @ApiOperation({
    summary: 'Danh sách phường/xã của một tỉnh/thành phố',
    operationId: 'location_list_wards',
  })
  @ApiParam({ name: 'code', example: '79', description: 'Mã tỉnh 2 chữ số' })
  @ApiOkResponse({ schema: { example: ResEx.location.wards } })
  listWards(@Param('code', ProvinceCodePipe) code: string) {
    return this.locationService.listWards(code);
  }
}
